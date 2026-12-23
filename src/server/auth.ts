// Login sessions: a signed token in an httpOnly cookie (web) or an
// "Authorization: Bearer <token>" header (for a future mobile app).
import { realBalance } from "./wallet-real";
import { cookies } from "next/headers";
import { sign, verify } from "./crypto";
import { ApiError } from "./http";
import { otpDemoMode } from "./sms";
import { getStore, type UserRecord } from "./db";

export const SESSION_COOKIE = "kart_session";
const SESSION_DAYS = 30;

// demo: made while login codes were shown on screen, so anyone could have made it. It ends when real SMS starts.
type Session = { sub: string; iat: number; exp: number; kind?: string; demo?: true };

export function createSessionToken(userId: string) {
  const now = Date.now();
  return { token: sign({ sub: userId, iat: now, exp: now + SESSION_DAYS * 86400_000, ...(otpDemoMode() ? { demo: true as const } : {}) } satisfies Session), maxAge: SESSION_DAYS * 86400 };
}

export async function setSessionCookie(token: string, maxAge: number) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

async function tokenFrom(req: Request) {
  const h = req.headers.get("authorization");
  if (h?.startsWith("Bearer ")) return h.slice(7).trim();
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function currentUser(req: Request): Promise<UserRecord | null> {
  const s = verify<Session>(await tokenFrom(req));
  if (!s || s.kind || typeof s.sub !== "string" || s.exp < Date.now()) return null; // staff tokens are not customer logins
  if (s.demo && !otpDemoMode()) return null;
  const u = await getStore().findUser(s.sub);
  return u?.loginsFrom && s.iat < u.loginsFrom ? null : u;
}

export async function requireUser(req: Request): Promise<UserRecord> {
  const u = await currentUser(req);
  if (!u) throw new ApiError(401, "unauthorized", "Please log in to continue.");
  return u;
}

/** Finds the account for this phone, or makes a new one (first login = sign up). */
export function loginPhone(phone: string) {
  return getStore().loginPhone(phone);
}

/** What the API shows about a user (no internal fields). */
export function publicUser(u: UserRecord) {
  return { id: u.id, phone: u.phone, name: u.name ?? null, email: u.email ?? null, wallet: u.wallet, createdAt: u.createdAt };
}

/** For the customer: the wallet money they can really spend. */
export const publicMe = async (u: UserRecord) => ({ ...publicUser(u), wallet: await realBalance(u.id, u.wallet) });
