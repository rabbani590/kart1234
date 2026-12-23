// Logging in through the Pakkinti Basket API (src/app/api/auth): a code by SMS or email, a password, or
// Google (google-login.ts). While SMS is a dummy the API hands back the code (demoOtp) and the login box shows it.
import { apiFetch } from "@/lib/backend";

export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 30;

export type ApiUser = { id: string; phone: string; name: string | null; email: string | null; wallet: number };

/** Valid Indian mobile: 10 digits starting 6-9. */
export function isValidPhone(phone: string) {
  return /^[6-9]\d{9}$/.test(phone);
}

export async function sendOtp(
  phone: string,
): Promise<{ ok: true; otpToken: string; resendIn: number; demoOtp?: string } | { ok: false; error: string; retryAfter?: number }> {
  if (!isValidPhone(phone)) return { ok: false, error: "Enter a valid 10-digit mobile number" };
  const r = await apiFetch<{ otpToken: string; resendIn: number; demoOtp?: string }>("/api/auth/send-otp", { body: { phone } });
  if (!r.ok) return { ok: false, error: r.error, retryAfter: typeof r.extra?.retryAfter === "number" ? r.extra.retryAfter : undefined };
  return { ok: true, ...r.data };
}

/** passwordToken: lets the customer create or replace a password right after a login with a code. */
export type LoggedIn = { user: ApiUser; hasPassword?: boolean; passwordToken?: string };
/** A Google or email login that is proven but not linked to a phone number yet. */
export type Join = { joinToken: string; email: string };
/** Google and codes by email answer with a login or, the first time, ask for the phone number. */
export type IdentityAnswer = ({ needPhone: false } & LoggedIn) | ({ needPhone: true; name: string | null } & Join);

export const verifyOtp = (phone: string, otp: string, otpToken: string, joinToken?: string) => apiFetch<LoggedIn>("/api/auth/verify-otp", { body: { phone, otp, otpToken, joinToken } });

export const sendEmailCode = (email: string) => apiFetch<{ emailToken: string; resendIn: number }>("/api/auth/email/send", { body: { email } });
export const verifyEmailCode = (email: string, otp: string, emailToken: string) => apiFetch<IdentityAnswer>("/api/auth/email/verify", { body: { email, otp, emailToken } });

/** login: the phone number or the email address. */
export const askHasPassword = (login: string) => apiFetch<{ password: boolean }>("/api/auth/methods", { body: { login } });
export const passwordLogin = (login: string, password: string) => apiFetch<LoggedIn>("/api/auth/password", { body: { login, password } });
export const savePassword = (password: string, passwordToken: string) => apiFetch("/api/me/password", { body: { password, passwordToken } });

export type LoginOptions = { google: boolean; email: boolean; password: boolean };
const NONE: LoginOptions = { google: false, email: false, password: false };
let options: Promise<LoginOptions> | null = null;

/** Which logins the server offers besides a code by SMS. A slow or failed answer means none. */
export function loginOptions() {
  options ??= apiFetch<LoginOptions>("/api/auth/options").then((r) => {
    if (r.ok) return r.data;
    options = null; // ask again next time
    return NONE;
  });
  return Promise.race([options, new Promise<LoginOptions>((done) => setTimeout(done, 2500, NONE))]);
}

export async function fetchMe(): Promise<ApiUser | null | undefined> {
  const r = await apiFetch<{ user: ApiUser | null }>("/api/auth/me");
  return r.ok ? r.data.user : undefined; // undefined = couldn't tell (offline)
}

export function logoutApi() {
  return apiFetch("/api/auth/logout", { method: "POST", body: {} });
}

export function saveEmail(email: string) {
  return apiFetch("/api/me", { method: "PATCH", body: { email } });
}

export function saveName(name: string) {
  return apiFetch("/api/me", { method: "PATCH", body: { name } });
}
