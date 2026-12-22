// Slows down password and PIN guessing on the store-side logins. Wrong tries are counted in
// memory, so each server copy counts for itself and a restart clears them.
import { ApiError, clientIp } from "./http";

const WINDOW_MS = 15 * 60_000;
const DAY_MS = 86400_000;
const PER_LOGIN = 5; // wrong tries for one login from one address, per 15 minutes
const PER_ADDRESS = 20; // ...for all logins together, so a shop's shared Wi-Fi isn't locked by one typo
// From all addresses together. A 4-digit PIN has only 10,000 values; the admin has a real password.
const PER_LOGIN_A_DAY: Record<string, number> = { admin: 500 };
const PER_PIN_A_DAY = 100;

type Try = { kind: string; id: string; ip: string; at: number };
type Mem = { wrong: Try[]; known: Map<string, number> };
const g = globalThis as unknown as { __kartLoginGuard?: Mem };
const mem: Mem = (g.__kartLoginGuard ??= { wrong: [], known: new Map() });

/**
 * Runs a login check. `check` returns null when the ID or password is wrong.
 * An address that has logged in before is spared the daily limit, so a stranger guessing
 * from elsewhere can't lock the real person out.
 */
export async function guardLogin<T>(req: Request, kind: string, id: string, check: () => Promise<T | null> | T | null, wrongText: string, wrongCode = "bad_login"): Promise<T> {
  const now = Date.now();
  const ip = clientIp(req);
  const who = `${kind}|${id}|${ip}`;
  mem.wrong = mem.wrong.filter((t) => now - t.at < DAY_MS);
  const here = mem.wrong.filter((t) => t.kind === kind && t.ip === ip && now - t.at < WINDOW_MS);
  const mine = here.filter((t) => t.id === id);
  const today = mem.wrong.filter((t) => t.kind === kind && t.id === id);
  const lock = (from: Try[], ms: number) => {
    const retryAfter = Math.max(1, Math.ceil((from[0].at + ms - now) / 1000));
    throw new ApiError(429, "login_locked", ms === DAY_MS ? "Too many wrong tries for this login. Try again tomorrow." : "Too many wrong tries. Please wait 15 minutes.", { retryAfter });
  };
  if (mine.length >= PER_LOGIN) lock(mine, WINDOW_MS);
  if (here.length >= PER_ADDRESS) lock(here, WINDOW_MS);
  if (today.length >= (PER_LOGIN_A_DAY[kind] ?? PER_PIN_A_DAY) && !mem.known.has(who)) lock(today, DAY_MS);

  // Counted before checking, so many guesses sent at once can't slip through together.
  const attempt: Try = { kind, id, ip, at: now };
  mem.wrong.push(attempt);
  let result: T | null;
  try {
    result = await check();
  } catch (e) {
    mem.wrong = mem.wrong.filter((t) => t !== attempt); // not a wrong password: the login is off, or the database failed
    throw e;
  }
  if (result === null) throw new ApiError(401, wrongCode, wrongText);
  mem.wrong = mem.wrong.filter((t) => !(t.kind === kind && t.id === id && t.ip === ip));
  if (mem.known.size > 5000) mem.known.clear();
  mem.known.set(who, now);
  return result;
}
