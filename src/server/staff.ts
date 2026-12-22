// Store-team logins: the admin (email + password) and packers (staff id + PIN).
// Tokens are signed like customer sessions but carry kind "staff" and a role, kept in
// the kart_staff cookie (web) or sent as "Authorization: Bearer <token>" (apps).
//
// Credentials come from ADMIN_EMAIL / ADMIN_PASSWORD; without them the demo login
// admin@kart.in / kart1234 works. Packers: STAFF_PINS="PK01:1234,PK02:5678" overrides
// the demo PIN 1234 for the packers in src/lib/packer.
import { cookies } from "next/headers";
import { STAFF } from "@/lib/packer";
import { sameText, sign, verify } from "./crypto";
import { ApiError } from "./http";

export type StaffRole = "admin" | "packer";
export type StaffSession = { kind: "staff"; sub: string; name: string; role: StaffRole; iat: number; exp: number };

export const STAFF_COOKIE = "kart_staff";
const HOURS = 12;

const DEMO_ADMIN = { email: "admin@kart.in", password: "kart1234" };

function adminCreds() {
  return { email: (process.env.ADMIN_EMAIL || DEMO_ADMIN.email).toLowerCase(), password: process.env.ADMIN_PASSWORD || DEMO_ADMIN.password };
}

function packerPin(id: string): string | null {
  const raw = process.env.STAFF_PINS?.trim(); // blank counts as not set
  const custom = raw ? raw.split(",").map((x) => x.trim().split(":")) : null;
  if (custom) return custom.find(([k]) => k?.toUpperCase() === id)?.[1] ?? null;
  return STAFF.find((s) => s.id === id)?.pin ?? null;
}

async function issue(sub: string, name: string, role: StaffRole) {
  const now = Date.now();
  const token = sign({ kind: "staff", sub, name, role, iat: now, exp: now + HOURS * 3600_000 } satisfies StaffSession);
  (await cookies()).set(STAFF_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: HOURS * 3600 });
  return { token, expiresIn: HOURS * 3600, staff: { id: sub, name, role } };
}

export async function adminLogin(email: unknown, password: unknown) {
  const c = adminCreds();
  if (typeof email !== "string" || typeof password !== "string" || !sameText(email.trim().toLowerCase(), c.email) || !sameText(password, c.password)) {
    throw new ApiError(401, "bad_login", "Wrong email or password.");
  }
  return issue("admin", "Store manager", "admin");
}

export async function packerLogin(staffId: unknown, pin: unknown) {
  const id = typeof staffId === "string" ? staffId.trim().toUpperCase() : "";
  const want = packerPin(id);
  if (!want || typeof pin !== "string" || !sameText(pin, want)) throw new ApiError(401, "bad_login", "Wrong staff ID or PIN.");
  return issue(id, STAFF.find((s) => s.id === id)?.name ?? id, "packer");
}

export async function staffLogout() {
  (await cookies()).delete(STAFF_COOKIE);
}

export async function currentStaff(req: Request): Promise<StaffSession | null> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(STAFF_COOKIE)?.value;
  const s = verify<StaffSession>(token);
  if (!s || s.kind !== "staff" || s.exp < Date.now()) return null;
  return s;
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
