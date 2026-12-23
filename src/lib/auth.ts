// Phone OTP login against the Pakkinti Basket API (src/app/api/auth). The SMS is a dummy for now,
// so the API hands back the code (demoOtp) and the login box shows it.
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

export async function verifyOtp(phone: string, otp: string, otpToken: string, joinToken?: string): Promise<{ ok: true; user: ApiUser } | { ok: false; error: string }> {
  const r = await apiFetch<{ user: ApiUser }>("/api/auth/verify-otp", { body: { phone, otp, otpToken, joinToken } });
  return r.ok ? { ok: true, user: r.data.user } : { ok: false, error: r.error };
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
