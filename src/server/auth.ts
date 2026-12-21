// Login sessions: a signed token in an httpOnly cookie (web) or an
// "Authorization: Bearer <token>" header (for a future mobile app).
import { cookies } from "next/headers";
import { sign, verify } from "./crypto";
import { ApiError } from "./http";
import { newId, read, write, type UserRecord } from "./db";

export const SESSION_COOKIE = "kart_session";
const SESSION_DAYS = 30;

type Session = { sub: string; iat: number; exp: number };

export function createSessionToken(userId: string) {
  const now = Date.now();
  return { token: sign({ sub: userId, iat: now, exp: now + SESSION_DAYS * 86400_000 } satisfies Session), maxAge: SESSION_DAYS * 86400 };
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
  if (!s || typeof s.sub !== "string" || s.exp < Date.now()) return null;
  return read((d) => d.users.find((u) => u.id === s.sub) ?? null);
}

export async function requireUser(req: Request): Promise<UserRecord> {
  const u = await currentUser(req);
  if (!u) throw new ApiError(401, "unauthorized", "Please log in to continue.");
  return u;
}

/** Finds the account for this phone, or makes a new one (first login = sign up). */
export function loginPhone(phone: string): { user: UserRecord; isNew: boolean } {
  return write((d) => {
    const now = Date.now();
    let user = d.users.find((u) => u.phone === phone);
    const isNew = !user;
    if (!user) {
      user = { id: newId("usr"), phone, createdAt: now, addresses: [], wallet: 0, walletTxns: [] };
      d.users.push(user);
    }
    user.lastLoginAt = now;
    return { user, isNew };
  });
}

/** What the API shows about a user (no internal fields). */
export function publicUser(u: UserRecord) {
  return { id: u.id, phone: u.phone, name: u.name ?? null, email: u.email ?? null, wallet: u.wallet, createdAt: u.createdAt };
}
