// Store owner app login: phone number + password, separate from the admin's email login.
// Tokens carry kind "owner", so an owner can't use /api/admin and an admin or packer
// token can't use /api/owner.
//
// Credentials come from OWNER_PHONE / OWNER_PASSWORD. The demo login (9000000001 /
// owner1234) only works while the admin login is the demo one too, so a live site that
// hasn't filled these in has no public owner login.
import { cookies } from "next/headers";
import { sameText, sign, verify } from "./crypto";
import { ApiError, clientIp } from "./http";

export type OwnerSession = { kind: "owner"; sub: "owner"; name: string; v: string; iat: number; exp: number };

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
  const c = ownerCreds();
  if (!c) throw new ApiError(503, "owner_login_off", "The store owner login is not set up yet. Fill in OWNER_PHONE and OWNER_PASSWORD on the server.");
  if (typeof phone !== "string" || typeof password !== "string" || !sameText(tenDigits(phone), c.phone) || !sameText(password, c.password)) {
    tries.push({ ip, at: now });
    throw new ApiError(401, "bad_login", "Wrong phone number or password.");
  }
  const maxAge = DAYS * 86400;
  const token = sign({ kind: "owner", sub: "owner", name: "Store owner", v: credsVersion()!, iat: now, exp: now + maxAge * 1000 } satisfies OwnerSession);
  (await cookies()).set(OWNER_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge });
  return { token, expiresIn: maxAge, owner: { name: "Store owner", phone: c.phone } };
}

export async function ownerLogout() {
  (await cookies()).delete(OWNER_COOKIE);
}

export async function currentOwner(req: Request): Promise<OwnerSession | null> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(OWNER_COOKIE)?.value;
  const s = verify<OwnerSession>(token);
  if (!s || s.kind !== "owner" || s.exp < Date.now() || s.v !== credsVersion()) return null;
  return s;
}

export async function requireOwner(req: Request): Promise<OwnerSession> {
  const s = await currentOwner(req);
  if (!s) throw new ApiError(401, "unauthorized", "Please log in to the store owner app.");
  return s;
}
