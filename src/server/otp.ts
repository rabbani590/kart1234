// Phone OTP login.
// 1. sendOtp: has a 6-digit code texted (sms.ts) and returns a signed ticket for it.
// 2. verifyOtp: checks the ticket, expiry, wrong-try limit and the code.
// With real SMS the SMS company makes and checks the code. In demo mode the ticket holds a hash
// of a code made here, which goes back to the browser.
// The limits are kept in the store, so every server copy sees them: each SMS costs money.
import { randomBytes, randomInt } from "node:crypto";
import { ApiError } from "./http";
import { sameText, sha256, sign, verify } from "./crypto";
import { getStore } from "./db";
import { checkSmsCode, otpDemoMode, startSmsCode } from "./sms";

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60;
export const RESEND_SECONDS = 30;
const HOUR = 3600_000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_SENDS_PER_IP = 60; // mobile networks put many phones behind one address
const MAX_WRONG_TRIES = 5;

export const isValidPhone = (p: unknown): p is string => typeof p === "string" && /^[6-9]\d{9}$/.test(p);

/** h: hash of a code made here; r: the SMS company's number for the code it made. */
type Ticket = { p: string; n: string; h?: string; r?: string; e: number };

/** Most codes texted in 24 hours by the whole site, so nobody can run up a big SMS bill. */
const dailyLimit = () => Number(process.env.SMS_DAILY_LIMIT) || 500;

const hit = (what: string, who: string, ms: number, max: number) => getStore().hit(`otp-${what}:${sha256(who).slice(0, 32)}`, ms, max);

const hashCode = (nonce: string, phone: string, code: string) => sha256(`${nonce}:${phone}:${code}`);

export async function sendOtp(phone: unknown, ip: string) {
  if (!isValidPhone(phone)) throw new ApiError(400, "invalid_phone", "Enter a valid 10-digit mobile number");
  const wait = await hit("wait", phone, RESEND_SECONDS * 1000, 1);
  if (!wait.ok) {
    const s = Math.ceil(wait.resetIn / 1000);
    throw new ApiError(429, "otp_cooldown", `Please wait ${s}s before asking for a new OTP`, { retryAfter: s });
  }
  const demo = otpDemoMode();
  const limits = [await hit("ip", ip, HOUR, MAX_SENDS_PER_IP), await hit("phone", phone, HOUR, MAX_SENDS_PER_HOUR)];
  if (limits.some((l) => !l.ok)) throw new ApiError(429, "otp_limit", "Too many OTP requests. Please try again in an hour.");
  if (!demo && !(await hit("day", "all", 24 * HOUR, dailyLimit())).ok) {
    console.error(`[sms] the site reached SMS_DAILY_LIMIT (${dailyLimit()}); no more codes are sent today`);
    throw new ApiError(429, "otp_limit", "Too many OTP requests. Please try again in an hour.");
  }

  const nonce = randomBytes(12).toString("base64url");
  const ticket = { p: phone, n: nonce, e: Date.now() + OTP_TTL_SECONDS * 1000 };
  if (!demo) {
    const { ref, waitSeconds } = await startSmsCode(phone, OTP_LENGTH);
    return { otpToken: sign({ ...ticket, r: ref } satisfies Ticket), expiresIn: OTP_TTL_SECONDS, resendIn: waitSeconds };
  }
  // No SMS: hand the code back so the app can show it.
  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
  return { otpToken: sign({ ...ticket, h: hashCode(nonce, phone, code) } satisfies Ticket), expiresIn: OTP_TTL_SECONDS, resendIn: RESEND_SECONDS, demoOtp: code };
}

/** Returns the verified phone number, or throws. */
export async function verifyOtp(phone: unknown, code: unknown, otpToken: unknown): Promise<string> {
  if (!isValidPhone(phone)) throw new ApiError(400, "invalid_phone", "Invalid mobile number");
  if (typeof code !== "string" || !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)) {
    throw new ApiError(400, "invalid_otp", "Enter the 6-digit OTP");
  }
  const t = verify<Ticket>(typeof otpToken === "string" ? otpToken : null);
  if (!t || t.p !== phone) throw new ApiError(400, "otp_session", "This OTP request is not valid. Please ask for a new OTP.");
  const now = Date.now();
  if (now > t.e) throw new ApiError(400, "otp_expired", "OTP expired. Please ask for a new one.");
  if (t.h && !otpDemoMode()) throw new ApiError(400, "otp_session", "This OTP request is not valid. Please ask for a new OTP.");
  // Every try is counted before the code is looked at, so many at once can't get past the limit.
  const tries = await hit("try", t.n, OTP_TTL_SECONDS * 1000, MAX_WRONG_TRIES);
  if (!tries.ok) throw new ApiError(429, "otp_locked", "Too many wrong tries. Please ask for a new OTP.");

  const answer = t.r ? await checkSmsCode(t.r, code) : t.h && sameText(hashCode(t.n, phone, code), t.h) ? "ok" : "wrong";
  if (answer === "expired") throw new ApiError(400, "otp_expired", "OTP expired. Please ask for a new one.");
  if (answer === "wrong") {
    const left = MAX_WRONG_TRIES - tries.n;
    throw new ApiError(400, "otp_wrong", left ? `Incorrect OTP. Tries left: ${left}` : "Incorrect OTP. Please ask for a new OTP.", { triesLeft: left });
  }
  if (answer === "used" || !(await hit("used", t.n, OTP_TTL_SECONDS * 1000, 1)).ok) {
    throw new ApiError(400, "otp_used", "This OTP was already used. Please ask for a new one.");
  }
  return phone;
}
