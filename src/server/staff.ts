// Store-team logins: the admin (email + password) and packers (staff id + PIN).
// Tokens are signed like customer sessions but carry kind "staff" and a role, kept in
// the kart_staff cookie (web) or sent as "Authorization: Bearer <token>" (apps).
//
// The admin's credentials come from ADMIN_EMAIL / ADMIN_PASSWORD; without them the demo login
// admin@pakkintibasket.in / basket1234 works. Packers are added by the admin on the admin page
// (src/server/packers.ts) with a PIN and a store. Packers work only on their own store's orders
// and stock, the admin on every store's. The demo packers PK01-PK03 (PIN 1234) are public, so
// they stop working once ADMIN_PASSWORD is set, like the demo owner and rider logins.
import { cookies } from "next/headers";
import { setActor } from "./actor";
import { sameText, sign, verify } from "./crypto";
import { ApiError } from "./http";
import { guardLogin } from "./login-guard";
import { allPackers, demoPacker, pinMatches } from "./packers";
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

/** A packer who may log in now: an active packer the admin added, or a demo one on a demo site. */
async function packerNow(id: string) {
  const list = await allPackers();
  const p = list.find((x) => x.id === id);
  if (p) return p.active ? { name: p.name, storeId: p.storeId, v: `p${p.pinVersion}`, check: (pin: string) => pinMatches(pin, p.pinHash) } : null;
  const d = demoPacker(id, list);
  return d ? { name: d.name, storeId: MAIN_STORE, v: "demo", check: (pin: string) => sameText(pin, d.pin) } : null;
}

/** Changes with the admin's password, so changing it ends old admin sessions. */
function adminVersion(): string {
  const c = adminCreds();
  return sign({ staff: "admin", role: "admin", secret: `${c.email}\n${c.password}` }).split(".")[1].slice(0, 16);
}

async function issue(sub: string, name: string, role: StaffRole, v: string, storeId?: string) {
  const now = Date.now();
  const token = sign({ kind: "staff", sub, name, role, v, iat: now, exp: now + HOURS * 3600_000 } satisfies StaffToken);
  (await cookies()).set(STAFF_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: HOURS * 3600 });
  return { token, expiresIn: HOURS * 3600, staff: { id: sub, name, role, ...(storeId && { storeId }) } };
}

export function adminLogin(req: Request, email: unknown, password: unknown) {
  const c = adminCreds();
  const right = typeof email === "string" && typeof password === "string" && sameText(email.trim().toLowerCase(), c.email) && sameText(password, c.password);
  return guardLogin(req, "admin", "admin", () => (right ? issue("admin", "Store manager", "admin", adminVersion()) : null), "Wrong email or password.");
}

export async function packerLogin(req: Request, staffId: unknown, pin: unknown) {
  const id = typeof staffId === "string" ? staffId.trim().toUpperCase().slice(0, 10) : "";
  const code = typeof pin === "string" ? pin : "";
  return guardLogin(
    req,
    "packer",
    id || "?",
    async () => {
      const p = await packerNow(id);
      if (!p || !p.check(code)) return null;
      return issue(id, p.name, "packer", p.v, p.storeId);
    },
    "Wrong staff ID or PIN.",
  );
}

export async function staffLogout() {
  (await cookies()).delete(STAFF_COOKIE);
}

export async function currentStaff(req: Request): Promise<StaffSession | null> {
  const h = req.headers.get("authorization");
  const token = h?.startsWith("Bearer ") ? h.slice(7).trim() : (await cookies()).get(STAFF_COOKIE)?.value;
  const s = verify<StaffToken>(token);
  if (!s || s.kind !== "staff" || s.exp < Date.now() || !s.v) return null;
  if (s.role === "admin") return s.v === adminVersion() ? { ...s, storeId: undefined } : null;
  // Read on every request, so a new PIN, a block or a move to another store counts at once.
  const p = await packerNow(s.sub);
  return p && p.v === s.v ? { ...s, name: p.name, storeId: p.storeId } : null;
}

/** Any signed-in store team member (admin or packer). */
export async function requireStaff(req: Request): Promise<StaffSession> {
  const s = await currentStaff(req);
  if (!s) throw new ApiError(401, "unauthorized", "Please log in to the store panel.");
  setActor({ role: s.role, id: s.sub, name: s.name });
  return s;
}

/** The store admin only. */
export async function requireAdmin(req: Request): Promise<StaffSession> {
  const s = await requireStaff(req);
  if (s.role !== "admin") throw new ApiError(403, "forbidden", "Only the store admin can do this.");
  return s;
}
