// A password for customers, so most logins need no SMS. It is made right after a login with a code,
// and replaced the same way when it is forgotten. The phone number or a proven email address opens it.
import { randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { createSessionToken, publicMe } from "./auth";
import { sameText, sha256, sign, verify } from "./crypto";
import { getStore } from "./db";
import { isEmail } from "./email";
import { ApiError, clientIp } from "./http";
import { identityLoginOn, requireIdentityLogin } from "./identities";
import { guardLogin } from "./login-guard";
import { isValidPhone } from "./otp";

const TICKET_MINUTES = 15;
const MIN = 8;
const MAX = 100;
const COMMON = /^(?:(.)\1+|0?123456789?0?|87654321|password\d*|qwerty\w*|abcd1234|pakkinti\w*)$/i;

const slow = promisify(scrypt) as (pw: string, salt: string, length: number) => Promise<Buffer>;
const hash = async (pw: string, salt = randomBytes(16).toString("hex")) => `${salt}:${(await slow(pw, salt, 32)).toString("hex")}`;
const matches = async (pw: string, saved: string) => sameText(await hash(pw, saved.split(":")[0]), saved);

type PasswordTicket = { kind: "password"; u: string; at: number };

/** Goes along with every login by code or Google: whether there is a password, and a ticket to make or replace it. */
export async function passwordStep(userId: string): Promise<{ hasPassword: boolean; passwordToken?: string }> {
  if (!identityLoginOn()) return { hasPassword: false }; // see identityLoginOn: anyone could be this "customer"
  const has = await getStore().userPassword(userId);
  return { hasPassword: !!has, passwordToken: sign({ kind: "password", u: userId, at: Date.now() } satisfies PasswordTicket) };
}

function readLogin(v: unknown): { phone: string } | { email: string } {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (isValidPhone(s)) return { phone: s };
  if (isEmail(s)) return { email: s };
  throw new ApiError(400, "bad_field", "Enter your mobile number or email address.");
}

/** So the login page can ask for the password, or send a code to someone who has none. */
export async function hasPassword(req: Request, login: unknown) {
  requireIdentityLogin();
  const who = readLogin(login);
  // It tells whether someone is a customer, so it can't be asked for long lists of numbers.
  const asked = await getStore().hit(`methods-ip:${sha256(clientIp(req)).slice(0, 32)}`, 3600_000, 200);
  if (!asked.ok) throw new ApiError(429, "too_many", "Too many tries. Please try again in an hour.");
  return !!(await getStore().passwordOf(who))?.password;
}

export async function passwordLogin(req: Request, body: Record<string, unknown>) {
  requireIdentityLogin();
  const who = readLogin(body.login);
  const pw = typeof body.password === "string" ? body.password.slice(0, MAX) : "";
  const found = await getStore().passwordOf(who);
  // Wrong tries count for the customer, not for the phone number and the email address apart.
  const id = found?.userId ?? ("phone" in who ? who.phone : who.email);
  const ok = await guardLogin(
    req,
    "customer",
    id,
    async () => {
      const good = await matches(pw, found?.password?.hash ?? "none:none"); // takes as long when there is no such customer
      return good && found ? found : null;
    },
    "Wrong password. Try again, or log in with a code.",
  );
  const { user } = await getStore().loginPhone(ok.phone); // stamps the login time
  const { token, maxAge } = createSessionToken(user.id);
  return { user: await publicMe(user), isNew: false, token, expiresIn: maxAge };
}

export async function savePassword(user: { id: string; phone: string }, body: Record<string, unknown>) {
  requireIdentityLogin();
  const t = typeof body.passwordToken === "string" ? verify<PasswordTicket>(body.passwordToken) : null;
  const store = getStore();
  const old = await store.userPassword(user.id);
  if (t?.kind !== "password" || t.u !== user.id || Date.now() - t.at > TICKET_MINUTES * 60_000 || (old && old.at >= t.at)) {
    throw new ApiError(403, "code_needed", "Please log in with a code again to change your password.");
  }
  const pw = typeof body.password === "string" ? body.password : "";
  if (pw.length < MIN) throw new ApiError(400, "weak_password", "The password must have at least 8 characters.");
  if (pw.length > MAX) throw new ApiError(400, "weak_password", "This password is too long.");
  if (COMMON.test(pw) || pw.includes(user.phone)) throw new ApiError(400, "weak_password", "This password is too easy to guess. Please choose another one.");
  await store.setPassword(user.id, { hash: await hash(pw), at: Date.now() });
  const { token, maxAge } = createSessionToken(user.id);
  return { token, expiresIn: maxAge };
}
