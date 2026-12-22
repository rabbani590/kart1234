// Phone OTP login.
// 1. sendOtp: makes a random 6-digit code, "texts" it (dummy SMS) and returns a
//    signed ticket holding a hash of the code. The code itself is never stored.
// 2. verifyOtp: checks the ticket, expiry, wrong-try limit and the code.
// Tickets are signed, so this works on any server copy. Rate limits and used tickets
// are tracked in memory, which is best effort on Vercel (one copy each).
import { randomBytes, randomInt } from "node:crypto";
import { ApiError } from "./http";
import { sameText, sha256, sign, verify } from "./crypto";
import { otpDemoMode, sendSms } from "./sms";

export const OTP_LENGTH = 6;
export const OTP_TTL_SECONDS = 5 * 60;
export const RESEND_SECONDS = 30;
const MAX_SENDS_PER_HOUR = 5;
const MAX_WRONG_TRIES = 5;

export const isValidPhone = (p: unknown): p is string => typeof p === "string" && /^[6-9]\d{9}$/.test(p);

type Ticket = { p: string; n: string; h: string; e: number };

type Mem = {
  sends: Map<string, number[]>; // phone or ip -> send times
  wrong: Map<string, { n: number; exp: number }>; // ticket nonce -> wrong tries
  used: Map<string, number>; // ticket nonce -> expiry (used once)
};
const g = globalThis as unknown as { __kartOtp?: Mem };
const mem: Mem = (g.__kartOtp ??= { sends: new Map(), wrong: new Map(), used: new Map() });

function prune(now: number) {
  for (const [k, times] of mem.sends) {
    const recent = times.filter((t) => now - t < 3600_000);
    if (recent.length) mem.sends.set(k, recent);
    else mem.sends.delete(k);
  }
  for (const [n, exp] of mem.used) if (exp < now) mem.used.delete(n);
  for (const [n, w] of mem.wrong) if (w.exp < now) mem.wrong.delete(n);
}

const hashCode = (nonce: string, phone: string, code: string) => sha256(`${nonce}:${phone}:${code}`);

export async function sendOtp(phone: unknown, ip: string) {
  if (!isValidPhone(phone)) throw new ApiError(400, "invalid_phone", "Enter a valid 10-digit mobile number");
  const now = Date.now();
  prune(now);

  const byPhone = mem.sends.get(phone) ?? [];
  const last = byPhone[byPhone.length - 1];
  if (last && now - last < RESEND_SECONDS * 1000) {
    const wait = Math.ceil((RESEND_SECONDS * 1000 - (now - last)) / 1000);
    throw new ApiError(429, "otp_cooldown", `Please wait ${wait}s before asking for a new OTP`, { retryAfter: wait });
  }
  const byIp = mem.sends.get(`ip:${ip}`) ?? [];
  if (byPhone.length >= MAX_SENDS_PER_HOUR || byIp.length >= MAX_SENDS_PER_HOUR * 4) {
    throw new ApiError(429, "otp_limit", "Too many OTP requests. Please try again in an hour.");
  }

  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
  const nonce = randomBytes(12).toString("base64url");
  const expiresAt = now + OTP_TTL_SECONDS * 1000;
  const otpToken = sign({ p: phone, n: nonce, h: hashCode(nonce, phone, code), e: expiresAt } satisfies Ticket);

  const sms = await sendSms(phone, `${code} is your Pakkinti Basket login OTP. It expires in 5 minutes. Do not share it with anyone.`);
  if (!sms.ok) throw new ApiError(502, "sms_failed", "Could not send the OTP. Please try again.");
  mem.sends.set(phone, [...byPhone, now]);
  mem.sends.set(`ip:${ip}`, [...byIp, now]);

  return {
    otpToken,
    expiresIn: OTP_TTL_SECONDS,
    resendIn: RESEND_SECONDS,
    // Dummy SMS: hand the code back so the app can show it. Removed when OTP_MODE=sms.
    ...(otpDemoMode() ? { demoOtp: code } : {}),
  };
}

/** Returns the verified phone number, or throws. */
export function verifyOtp(phone: unknown, code: unknown, otpToken: unknown): string {
  if (!isValidPhone(phone)) throw new ApiError(400, "invalid_phone", "Invalid mobile number");
  if (typeof code !== "string" || !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)) {
    throw new ApiError(400, "invalid_otp", "Enter the 6-digit OTP");
  }
  const t = verify<Ticket>(typeof otpToken === "string" ? otpToken : null);
  if (!t || t.p !== phone) throw new ApiError(400, "otp_session", "This OTP request is not valid. Please ask for a new OTP.");
  const now = Date.now();
  if (now > t.e) throw new ApiError(400, "otp_expired", "OTP expired. Please ask for a new one.");
  if (mem.used.has(t.n)) throw new ApiError(400, "otp_used", "This OTP was already used. Please ask for a new one.");
  const wrong = mem.wrong.get(t.n)?.n ?? 0;
  if (wrong >= MAX_WRONG_TRIES) throw new ApiError(429, "otp_locked", "Too many wrong tries. Please ask for a new OTP.");

  if (!sameText(hashCode(t.n, phone, code), t.h)) {
    mem.wrong.set(t.n, { n: wrong + 1, exp: t.e });
    const left = MAX_WRONG_TRIES - wrong - 1;
    throw new ApiError(400, "otp_wrong", left ? `Incorrect OTP. Tries left: ${left}` : "Incorrect OTP. Please ask for a new OTP.", { triesLeft: left });
  }
  mem.used.set(t.n, t.e);
  return phone;
}
