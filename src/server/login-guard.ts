// Slows down password and PIN guessing on the store-side logins. Wrong tries are counted in the
// database, so the limits hold on all server copies together and after a restart.
import { sha256 } from "./crypto";
import { getStore, newId } from "./db";
import { ApiError, clientIp } from "./http";
import type { LoginTry } from "./store/tries-types";

const WINDOW_MS = 15 * 60_000;
const DAY_MS = 86400_000;
const PER_LOGIN = 5; // wrong tries for one login from one address, per 15 minutes
const PER_ADDRESS = 20; // ...for all logins together, so a shop's shared Wi-Fi isn't locked by one typo
const PER_ADDRESS_OF: Record<string, number> = { customer: 100 }; // mobile networks put many customers behind one address
// From all addresses together. A 4-digit PIN has only 10,000 values; the admin has a real password.
const PER_LOGIN_A_DAY: Record<string, number> = { admin: 500 };
const PER_PIN_A_DAY = 100;

/**
 * Runs a login check. `check` returns null when the ID or password is wrong.
 * An address that has logged in before is spared the daily limit, so a stranger guessing
 * from elsewhere can't lock the real person out.
 */
export async function guardLogin<T>(req: Request, kind: string, id: string, check: () => Promise<T | null> | T | null, wrongText: string, wrongCode = "bad_login"): Promise<T> {
  const now = Date.now();
  // Only a hash of the address is kept: enough to recognise it, without a list of who came from where.
  const ip = sha256(`login ${clientIp(req)}`).slice(0, 24);
  const attempt: LoginTry = { id: newId("try"), kind, login: id.slice(0, 100), ip, at: now };

  // Counted as wrong before checking, so many guesses sent at once can't slip through together.
  const locked = await getStore().startTry(attempt, now - DAY_MS, (tries, known) => {
    const here = tries.filter((t) => t.ip === ip && now - t.at < WINDOW_MS);
    const mine = here.filter((t) => t.login === attempt.login);
    const today = tries.filter((t) => t.login === attempt.login);
    if (mine.length >= PER_LOGIN) return { from: mine[0].at, ms: WINDOW_MS };
    if (here.length >= (PER_ADDRESS_OF[kind] ?? PER_ADDRESS)) return { from: here[0].at, ms: WINDOW_MS };
    if (today.length >= (PER_LOGIN_A_DAY[kind] ?? PER_PIN_A_DAY) && !known) return { from: today[0].at, ms: DAY_MS };
    return null;
  });
  if (locked) {
    const retryAfter = Math.max(1, Math.ceil((locked.from + locked.ms - now) / 1000));
    throw new ApiError(429, "login_locked", locked.ms === DAY_MS ? "Too many wrong tries for this login. Try again tomorrow." : "Too many wrong tries. Please wait 15 minutes.", { retryAfter });
  }

  let result: T | null;
  try {
    result = await check();
  } catch (e) {
    await getStore().endTry(attempt, "undo").catch(() => {}); // not a wrong password: the login is off, or the database failed
    throw e;
  }
  if (result === null) throw new ApiError(401, wrongCode, wrongText);
  await getStore().endTry(attempt, "ok");
  return result;
}
