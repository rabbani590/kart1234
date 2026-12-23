// Login codes by email. These only prove that someone reads this mailbox; which account that opens
// is decided in identities.ts. Works like otp.ts, but a code is never shown on screen.
import { randomBytes, randomInt } from "node:crypto";
import { ApiError } from "./http";
import { sameText, sha256, sign, verify } from "./crypto";
import { getStore } from "./db";
import { emailOn, emailPage, isEmail, sendEmail } from "./email";
import { OTP_LENGTH } from "./otp";

const TTL_SECONDS = 10 * 60; // emails can be slower than SMS
const RESEND_SECONDS = 60;
const HOUR = 3600_000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_SENDS_PER_IP = 20;
const MAX_WRONG_TRIES = 5;

type Ticket = { kind: "email-code"; m: string; n: string; h: string; e: number };

const hit = (what: string, who: string, ms: number, max: number) => getStore().hit(`mail-${what}:${sha256(who).slice(0, 32)}`, ms, max);
const hashCode = (nonce: string, email: string, code: string) => sha256(`${nonce}:${email}:${code}`);

function clean(v: unknown) {
  const email = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (!isEmail(email)) throw new ApiError(400, "bad_email", "Enter a valid email address.");
  return email;
}

export async function sendEmailCode(to: unknown, ip: string) {
  const email = clean(to);
  if (!emailOn()) throw new ApiError(501, "email_off", "Emails aren't set up yet.");
  const wait = await hit("wait", email, RESEND_SECONDS * 1000, 1);
  if (!wait.ok) {
    const s = Math.ceil(wait.resetIn / 1000);
    throw new ApiError(429, "otp_cooldown", `Please wait ${s}s before asking for a new code`, { retryAfter: s });
  }
  const limits = [await hit("ip", ip, HOUR, MAX_SENDS_PER_IP), await hit("to", email, HOUR, MAX_SENDS_PER_HOUR)];
  if (limits.some((l) => !l.ok)) throw new ApiError(429, "otp_limit", "Too many codes asked for. Please try again in an hour.");

  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
  const n = randomBytes(12).toString("base64url");
  const warning = "Never tell this code to anyone. Pakkinti Basket never asks for it. If you didn't ask for it, ignore this email.";
  await sendEmail({
    kind: "code",
    to: email,
    subject: `${code} is your Pakkinti Basket login code`,
    html: emailPage(
      `<p>Your login code:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:8px 0">${code}</p>` +
        `<p>It works for 10 minutes.</p><p>మీ లాగిన్ కోడ్ ఇది. 10 నిమిషాల పాటు పనిచేస్తుంది. దీన్ని ఎవరికీ చెప్పకండి.</p><p style="font-size:12px;color:#5F7268">${warning}</p>`,
    ),
    text: `Your Pakkinti Basket login code is ${code}. It works for 10 minutes.\n\n${warning}`,
  });
  return { emailToken: sign({ kind: "email-code", m: email, n, h: hashCode(n, email, code), e: Date.now() + TTL_SECONDS * 1000 } satisfies Ticket), expiresIn: TTL_SECONDS, resendIn: RESEND_SECONDS };
}

/** Returns the proven address in small letters, or throws. */
export async function verifyEmailCode(to: unknown, code: unknown, emailToken: unknown): Promise<string> {
  const email = clean(to);
  if (typeof code !== "string" || !new RegExp(`^\\d{${OTP_LENGTH}}$`).test(code)) throw new ApiError(400, "invalid_otp", "Enter the 6-digit code");
  const t = verify<Ticket>(typeof emailToken === "string" ? emailToken : null);
  if (t?.kind !== "email-code" || t.m !== email) throw new ApiError(400, "otp_session", "This code is not valid. Please ask for a new one.");
  if (!(Date.now() < t.e)) throw new ApiError(400, "otp_expired", "This code has expired. Please ask for a new one.");
  // Counted before the code is looked at, so many tries at once can't get past the limit.
  const tries = await hit("try", t.n, TTL_SECONDS * 1000, MAX_WRONG_TRIES);
  if (!tries.ok) throw new ApiError(429, "otp_locked", "Too many wrong tries. Please ask for a new code.");
  if (!sameText(hashCode(t.n, email, code), t.h)) {
    throw new ApiError(400, "otp_wrong", "That code is not right.", { triesLeft: MAX_WRONG_TRIES - tries.n });
  }
  if (!(await hit("used", t.n, TTL_SECONDS * 1000, 1)).ok) throw new ApiError(400, "otp_used", "This code was already used. Please ask for a new one.");
  return email;
}
