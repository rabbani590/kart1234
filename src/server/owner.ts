// Store owner app login: phone number + password, separate from the admin's email login.
// Tokens carry kind "owner", so an owner can't use /api/admin and an admin or packer
// token can't use /api/owner. The token names the owner's shop (sub = store id), and every
// /api/owner route works only on that shop's orders and stock.
//
// Every owner login, the main store's included, is made by the admin on the Stores page
// (src/server/stores.ts). Until the admin sets up the main store's owner, a demo login
// (9000000001 / owner1234) works for the main store, but only while the admin login is the
// demo one too, so a live site never has a public owner login.
import { cookies } from "next/headers";
import type { ShopKind } from "@/lib/shops";
import { setActor } from "./actor";
import { sameText, sign, verify } from "./crypto";
import { ApiError } from "./http";
import { guardLogin } from "./login-guard";
import { MAIN_STORE } from "./store/types";
import { allStores, changeOwnerPassword, MAIN_STORE_NAME, mainEntry, passwordMatches, storeById, storeByOwnerPhone, type StoreRecord } from "./stores";

type OwnerToken = { kind: "owner"; sub: string; name: string; v: string; iat: number; exp: number };
/** sub is the store id (tokens from before stores existed say "owner": the main shop). */
export type OwnerSession = OwnerToken & { storeId: string; storeName: string; storeKind?: ShopKind; phone: string; mustChangePassword: boolean };

export const OWNER_COOKIE = "kart_owner";
const DAYS = 30; // the owner's own phone stays logged in

const DEMO_OWNER = { phone: "9000000001", password: "owner1234" };

const tenDigits = (s: string) => s.replace(/\D/g, "").slice(-10);

const DEMO_VERSION = "demo";

/** The demo owner login: only before the admin sets up the main store's owner, and only on a demo site. */
async function demoOwnerAllowed() {
  return !process.env.ADMIN_PASSWORD && !mainEntry(await allStores());
}

/** The token version that is valid for a store's owner right now, or null when no one may log in. */
export async function liveVersion(storeId: string): Promise<string | null> {
  const shop = await storeById(storeId);
  if (shop) return shop.active ? `s${shop.owner.version}` : null;
  return storeId === MAIN_STORE && (await demoOwnerAllowed()) ? DEMO_VERSION : null;
}

export async function ownerLogin(req: Request, phone: unknown, password: unknown) {
  const now = Date.now();
  const p = typeof phone === "string" ? tenDigits(phone) : "";
  const pw = typeof password === "string" ? password : "";
  // Wrong tries are limited per phone number and address (login-guard.ts), so a stranger
  // guessing one store's password can't lock out the other stores.
  const session = await guardLogin(
    req,
    "owner",
    p,
    async (): Promise<OwnerSession | null> => {
      const shop = p ? await storeByOwnerPhone(p) : null;
      if (shop) {
        if (!passwordMatches(pw, shop.owner.passHash)) return null;
        if (!shop.active) throw new ApiError(403, "store_off", "This store's login is turned off. Please ask the Pakkinti Basket admin.");
        return shopSession(shop, now);
      }
      if (!(await demoOwnerAllowed())) {
        // No such owner. Say so plainly only while no owner login exists at all.
        if (!(await allStores()).length) throw new ApiError(503, "owner_login_off", "No store owner login is set up yet. Ask the admin to set it up on the Stores page.");
        return null;
      }
      if (!sameText(p, DEMO_OWNER.phone) || !sameText(pw, DEMO_OWNER.password)) return null;
      return { kind: "owner", sub: MAIN_STORE, name: "Store owner", v: DEMO_VERSION, iat: now, exp: now + DAYS * 86400_000, storeId: MAIN_STORE, storeName: MAIN_STORE_NAME, phone: DEMO_OWNER.phone, mustChangePassword: false };
    },
    "Wrong phone number or password.",
  );
  return issueToken(session);
}

export function shopSession(shop: StoreRecord, now: number): OwnerSession {
  return {
    kind: "owner",
    sub: shop.id,
    name: shop.owner.name,
    v: `s${shop.owner.version}`,
    iat: now,
    exp: now + DAYS * 86400_000,
    storeId: shop.id,
    storeName: shop.name,
    ...(shop.kind ? { storeKind: shop.kind } : {}),
    phone: shop.owner.phone,
    mustChangePassword: shop.owner.mustChange,
  };
}

/** What the app gets back from login and password change. */
export const ownerView = (s: OwnerSession) => ({
  owner: { name: s.name, phone: s.phone },
  store: { id: s.storeId, name: s.storeName, ...(s.storeKind ? { kind: s.storeKind } : {}) }, // kind: a local shop with its own items
  mustChangePassword: s.mustChangePassword,
});

/** Signs a token for this session and sets the cookie. */
export async function issueToken(s: OwnerSession) {
  const maxAge = DAYS * 86400;
  const token = sign({ kind: "owner", sub: s.sub, name: s.name, v: s.v, iat: s.iat, exp: s.exp } satisfies OwnerToken);
  (await cookies()).set(OWNER_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge });
  return { token, expiresIn: maxAge, ...ownerView(s) };
}

export async function ownerLogout() {
  (await cookies()).delete(OWNER_COOKIE);
}

export async function currentOwner(req: Request): Promise<OwnerSession | null> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(OWNER_COOKIE)?.value;
  const t = verify<OwnerToken>(token);
  if (!t || t.kind !== "owner" || t.exp < Date.now()) return null;
  if (t.sub === MAIN_STORE && t.v === DEMO_VERSION) {
    if (!(await demoOwnerAllowed())) return null;
    return { ...t, storeId: MAIN_STORE, storeName: MAIN_STORE_NAME, phone: DEMO_OWNER.phone, mustChangePassword: false };
  }
  // A reset, a new phone number, a password change or the store being turned off changes the version.
  const shop = await storeById(t.sub);
  if (!shop || !shop.active || t.v !== `s${shop.owner.version}`) return null;
  return { ...t, name: shop.owner.name, storeId: shop.id, storeName: shop.name, ...(shop.kind ? { storeKind: shop.kind } : {}), phone: shop.owner.phone, mustChangePassword: shop.owner.mustChange };
}

/** A first or reset password (known to the admin too) opens nothing except choosing a new one: `temporaryOk`. */
export async function requireOwner(req: Request, { temporaryOk = false } = {}): Promise<OwnerSession> {
  const s = await currentOwner(req);
  if (!s) throw new ApiError(401, "unauthorized", "Please log in to the store owner app.");
  if (s.mustChangePassword && !temporaryOk) throw new ApiError(403, "password_change_needed", "Please choose your own password first.");
  setActor({ role: "owner", id: s.storeId, name: `${s.name} (${s.storeName})` });
  return s;
}

/** POST /api/owner/password  { current, next } -> a fresh login (older tokens stop working). */
export async function changePassword(req: Request, s: OwnerSession, current: unknown, next: unknown) {
  if (s.v === DEMO_VERSION) throw new ApiError(409, "demo_login", "This is the demo login. The admin sets up the real owner login on the Stores page.");
  // Counted like login tries, so someone holding the owner's phone can't guess the password here.
  const shop = await guardLogin(req, "owner", s.phone, () => changeOwnerPassword(s.storeId, current, next), "Current password is wrong.", "bad_password");
  return issueToken(shopSession(shop, Date.now()));
}
