// Store owner app login: phone number + password, separate from the admin's email login.
// Tokens carry kind "owner", so an owner can't use /api/admin and an admin or packer
// token can't use /api/owner. The token names the owner's shop (sub = store id), and every
// /api/owner route works only on that shop's orders and stock.
//
// Shops the admin creates (src/server/stores.ts) have their own owner phone and password.
// The main shop's owner uses OWNER_PHONE / OWNER_PASSWORD. Its demo login (9000000001 /
// owner1234) only works while the admin login is the demo one too, so a live site that
// hasn't filled these in has no public owner login.
import { cookies } from "next/headers";
import { sameText, sign, verify } from "./crypto";
import { ApiError, clientIp } from "./http";
import { MAIN_STORE } from "./store/types";
import { changeOwnerPassword, MAIN_STORE_NAME, passwordMatches, storeById, storeByOwnerPhone, type StoreRecord } from "./stores";

type OwnerToken = { kind: "owner"; sub: string; name: string; v: string; iat: number; exp: number };
/** sub is the store id (tokens from before stores existed say "owner": the main shop). */
export type OwnerSession = OwnerToken & { storeId: string; storeName: string; phone: string; mustChangePassword: boolean };

export const OWNER_COOKIE = "kart_owner";
const DAYS = 30; // the owner's own phone stays logged in

const DEMO_OWNER = { phone: "9000000001", password: "owner1234" };

const tenDigits = (s: string) => s.replace(/\D/g, "").slice(-10);

function ownerCreds() {
  const phone = tenDigits(process.env.OWNER_PHONE || "");
  const password = process.env.OWNER_PASSWORD || "";
  if (phone && password) return { phone, password };
  return process.env.ADMIN_PASSWORD || phone || password ? null : DEMO_OWNER;
}

/** Changes with the phone or password, so changing either logs out every phone. */
export function credsVersion(): string | null {
  const c = ownerCreds();
  return c && sign({ owner: c.phone, password: c.password }).split(".")[1].slice(0, 16);
}

// Wrong passwords, counted in memory: 5 from one address or 50 in all per 15 minutes.
const WINDOW_MS = 15 * 60_000;
const g = globalThis as unknown as { __kartOwnerTries?: { ip: string; at: number }[] };

function recentTries(now: number) {
  return (g.__kartOwnerTries = (g.__kartOwnerTries ?? []).filter((t) => now - t.at < WINDOW_MS));
}

export async function ownerLogin(req: Request, phone: unknown, password: unknown) {
  const now = Date.now();
  const ip = clientIp(req);
  const tries = recentTries(now);
  if (tries.length >= 50 || tries.filter((t) => t.ip === ip).length >= 5) {
    throw new ApiError(429, "too_many_tries", "Too many wrong tries. Please wait 15 minutes.");
  }
  const p = typeof phone === "string" ? tenDigits(phone) : "";
  const shop = p ? await storeByOwnerPhone(p) : null;
  if (shop) {
    if (typeof password !== "string" || !passwordMatches(password, shop.owner.passHash)) {
      tries.push({ ip, at: now });
      throw new ApiError(401, "bad_login", "Wrong phone number or password.");
    }
    if (!shop.active) throw new ApiError(403, "store_off", "This store's login is turned off. Please ask the Kart admin.");
    return issueToken(shopSession(shop, now));
  }
  const c = ownerCreds();
  if (!c) throw new ApiError(503, "owner_login_off", "The store owner login is not set up yet. Fill in OWNER_PHONE and OWNER_PASSWORD on the server.");
  if (typeof password !== "string" || !sameText(p, c.phone) || !sameText(password, c.password)) {
    tries.push({ ip, at: now });
    throw new ApiError(401, "bad_login", "Wrong phone number or password.");
  }
  return issueToken({ kind: "owner", sub: MAIN_STORE, name: "Store owner", v: credsVersion()!, iat: now, exp: now + DAYS * 86400_000, storeId: MAIN_STORE, storeName: MAIN_STORE_NAME, phone: c.phone, mustChangePassword: false });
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
    phone: shop.owner.phone,
    mustChangePassword: shop.owner.mustChange,
  };
}

/** What the app gets back from login and password change. */
export const ownerView = (s: OwnerSession) => ({
  owner: { name: s.name, phone: s.phone },
  store: { id: s.storeId, name: s.storeName },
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
  if (t.sub === MAIN_STORE || t.sub === "owner") {
    const c = ownerCreds();
    if (!c || t.v !== credsVersion()) return null;
    return { ...t, storeId: MAIN_STORE, storeName: MAIN_STORE_NAME, phone: c.phone, mustChangePassword: false };
  }
  // A reset, a new phone number, a password change or the store being turned off changes the version.
  const shop = await storeById(t.sub);
  if (!shop || !shop.active || t.v !== `s${shop.owner.version}`) return null;
  return { ...t, name: shop.owner.name, storeId: shop.id, storeName: shop.name, phone: shop.owner.phone, mustChangePassword: shop.owner.mustChange };
}

export async function requireOwner(req: Request): Promise<OwnerSession> {
  const s = await currentOwner(req);
  if (!s) throw new ApiError(401, "unauthorized", "Please log in to the store owner app.");
  return s;
}

/** POST /api/owner/password  { current, next } -> a fresh login (older tokens stop working). */
export async function changePassword(s: OwnerSession, current: unknown, next: unknown) {
  if (s.storeId === MAIN_STORE) {
    throw new ApiError(409, "password_on_server", "The main store's password is OWNER_PASSWORD on the server. Ask the admin to change it there.");
  }
  return issueToken(shopSession(await changeOwnerPassword(s.storeId, current, next), Date.now()));
}
