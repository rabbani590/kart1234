// Store-team logins: the admin (email + password) and packers (staff id + PIN).
// Tokens are signed like customer sessions but carry kind "staff" and a role, kept in
// the kart_staff cookie (web) or sent as "Authorization: Bearer <token>" (apps).
//
// Credentials come from ADMIN_EMAIL / ADMIN_PASSWORD; without them the demo login
// admin@pakkintibasket.in / basket1234 works. Packers: STAFF_PINS="PK01:1234,PK02:5678" overrides
// the demo PIN 1234 for the packers in src/lib/packer. A third part, PK02:5678:ST01, puts the
// packer in that store; without it they belong to the main store. Packers work only on their own
// store's orders and stock, the admin on every store's. The demo PINs are public, so they stop
// working once ADMIN_PASSWORD is set, like the demo owner and rider logins.
import { cookies } from "next/headers";
import { STAFF } from "@/lib/packer";
import { sameText, sign, verify } from "./crypto";
import { ApiError } from "./http";
import { guardLogin } from "./login-guard";
import { MAIN_STORE } from "./store/types";

export type StaffRole = "admin" | "packer";
type StaffToken = { kind: "staff"; sub: string; name: string; role: StaffRole; v: string; iat: number; exp: number };
/** storeId: the packer's store; left out for the admin, who works on every store. */
export type StaffSession = StaffToken & { storeId?: string };

export const STAFF_COOKIE = "kart_staff";
const HOURS = 12;

const DEMO_ADMIN = { email: "admin@pakkintibasket.in", password: "basket1234" };

function adminCreds() {
  return { email: (process.env.ADMIN_EMAIL || DEMO_ADMIN.email).toLowerCase(), password: process.env.ADMIN_PASSWORD || DEMO_ADMIN.password };
}

/** This packer's [ID, PIN, store] in STAFF_PINS; null when STAFF_PINS is blank. */
function pinEntry(id: string) {
  const raw = process.env.STAFF_PINS?.trim(); // blank counts as not set
  if (!raw) return null;
  return raw.split(",").map((x) => x.split(":").map((y) => y.trim())).find(([k]) => k.toUpperCase() === id) ?? [];
}

function packerStore(id: string) {
  const store = pinEntry(id)?.[2];
  return !store || store.toLowerCase() === MAIN_STORE ? MAIN_STORE : store.toUpperCase();
}

function packerPin(id: string): string | null {
  const custom = pinEntry(id);
  if (custom) return custom[1] || null;
  if (process.env.ADMIN_PASSWORD) return null;
  return STAFF.find((s) => s.id === id)?.pin ?? null;
}

/** Changes with the login's password or PIN, so changing it (or removing the packer) ends old sessions. */
function credsVersion(sub: string, role: StaffRole): string | null {
  const c = adminCreds();
  const secret = role === "admin" ? `${c.email}\n${c.password}` : packerPin(sub);
  return secret && sign({ staff: sub, role, secret }).split(".")[1].slice(0, 16);
}

async function issue(sub: string, name: string, role: StaffRole) {
  const now = Date.now();
  const token = sign({ kind: "staff", sub, name, role, v: credsVersion(sub, role)!, iat: now, exp: now + HOURS * 3600_000 } satisfies StaffToken);
  (await cookies()).set(STAFF_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: HOURS * 3600 });
  return { token, expiresIn: HOURS * 3600, staff: { id: sub, name, role, ...(role === "packer" && { storeId: packerStore(sub) }) } };
}

export function adminLogin(req: Request, email: unknown, password: unknown) {
  const c = adminCreds();
  const right = typeof email === "string" && typeof password === "string" && sameText(email.trim().toLowerCase(), c.email) && sameText(password, c.password);
  return guardLogin(req, "admin", "admin", () => (right ? issue("admin", "Store manager", "admin") : null), "Wrong email or password.");
}

export async function packerLogin(req: Request, staffId: unknown, pin: unknown) {
  const id = typeof staffId === "string" ? staffId.trim().toUpperCase() : "";
  if (!process.env.STAFF_PINS?.trim() && process.env.ADMIN_PASSWORD) {
    throw new ApiError(503, "staff_login_off", "Packer logins are not set up yet. Fill in STAFF_PINS on the server.");
  }
  const want = packerPin(id);
  const right = !!want && typeof pin === "string" && sameText(pin, want);
  return guardLogin(req, "packer", want ? id : "?", () => (right ? issue(id, STAFF.find((s) => s.id === id)?.name ?? id, "packer") : null), "Wrong staff ID or PIN.");
}

export async function staffLogout() {
  (await cookies()).delete(STAFF_COOKIE);
}

export async function currentStaff(req: Request): Promise<StaffSession | null> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(STAFF_COOKIE)?.value;
  const s = verify<StaffToken>(token);
  if (!s || s.kind !== "staff" || s.exp < Date.now() || !s.v || s.v !== credsVersion(s.sub, s.role)) return null;
  // Read on every request, so moving a packer to another store counts at once.
  return { ...s, storeId: s.role === "packer" ? packerStore(s.sub) : undefined };
}

/** Any signed-in store team member (admin or packer). */
export async function requireStaff(req: Request): Promise<StaffSession> {
  const s = await currentStaff(req);
  if (!s) throw new ApiError(401, "unauthorized", "Please log in to the store panel.");
  return s;
}

/** The store admin only. */
export async function requireAdmin(req: Request): Promise<StaffSession> {
  const s = await requireStaff(req);
  if (s.role !== "admin") throw new ApiError(403, "forbidden", "Only the store admin can do this.");
  return s;
}
