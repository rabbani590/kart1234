// Logging in with something other than the phone number: a Google account, or an email address.
// (Passwords are in passwords.ts.)
// The phone number stays the real account. The first time, the customer also proves their number
// with one SMS code, and the login is linked to that number's account. After that no SMS is needed.
//
// Never look up an account by the email in the profile: customers type that themselves.
import { createSessionToken, publicMe } from "./auth";
import { sign, verify } from "./crypto";
import { getStore, type UserRecord } from "./db";
import { ApiError } from "./http";
import { passwordStep } from "./passwords";
import { otpDemoMode } from "./sms";
import type { Provider } from "./store/identities";

export type Identity = { provider: Provider; id: string; email: string; name?: string };

const JOIN_MINUTES = 30;
type JoinTicket = { kind: "join"; i: Identity; e: number };

/**
 * Off while login codes are shown on screen: the phone check then proves nothing, and a link made
 * to someone else's number would keep working after real SMS starts.
 */
export const identityLoginOn = () => !otpDemoMode();

export function requireIdentityLogin() {
  if (!identityLoginOn()) throw new ApiError(503, "login_off", "This way to log in is not available yet. Please use your mobile number.");
}

/** Call this only once it is proven that the customer owns this Google account or email address. */
export async function loginWithIdentity(i: Identity) {
  requireIdentityLogin();
  const user = await getStore().loginIdentity(i);
  if (!user) {
    const ticket: JoinTicket = { kind: "join", i, e: Date.now() + JOIN_MINUTES * 60_000 };
    return { needPhone: true as const, joinToken: sign(ticket), email: i.email, name: i.name ?? null };
  }
  const { token, maxAge } = createSessionToken(user.id);
  return { needPhone: false as const, user: await publicMe(user), isNew: false, token, expiresIn: maxAge, ...(await passwordStep(user.id)) };
}

/**
 * After the SMS code was right: links the login that is waiting for it. An old or broken ticket is
 * left out rather than refused, since the customer's code is used up and they are logged in anyway.
 */
export async function linkWaiting(joinToken: unknown, user: UserRecord): Promise<{ user: UserRecord; linked: boolean }> {
  const t = typeof joinToken === "string" ? verify<JoinTicket>(joinToken) : null;
  if (t?.kind !== "join" || t.e < Date.now() || !identityLoginOn()) return { user, linked: false };
  const store = getStore();
  await store.linkIdentity(t.i, user.id);
  // Google itself runs gmail.com, so that address is proven too: a code by email or a password works with it from now on.
  if (t.i.provider === "google" && t.i.email.endsWith("@gmail.com")) await store.linkIdentity({ provider: "email", id: t.i.email }, user.id, true);
  const fill = { ...(!user.name && t.i.name ? { name: t.i.name } : {}), ...(!user.email ? { email: t.i.email } : {}) };
  return { user: Object.keys(fill).length ? await store.updateUser(user.id, fill) : user, linked: true };
}
