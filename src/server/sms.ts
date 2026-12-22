// Login codes by SMS, through Message Central (VerifyNow). It makes the code, texts it and
// checks it, and needs no DLT registration of our own. Without its keys the code is shown on
// screen (demo). To change company, replace startSmsCode and checkSmsCode.
import { ApiError } from "./http";

const API = () => (process.env.MESSAGECENTRAL_API_URL || "https://cpaas.messagecentral.com").replace(/\/+$/, "");
const keys = () => {
  const customerId = process.env.MESSAGECENTRAL_CUSTOMER_ID?.trim();
  const password = process.env.MESSAGECENTRAL_PASSWORD?.trim();
  return customerId && password ? { customerId, password } : null;
};

/**
 * In demo mode the OTP comes back in the API response so anyone can log in. The SMS keys end it;
 * OTP_MODE=demo brings it back, and OTP_MODE=sms never shows a code, even without keys.
 */
export const otpDemoMode = () => process.env.OTP_MODE === "demo" || (process.env.OTP_MODE !== "sms" && !keys());

type Reply = { responseCode?: number | string; status?: number; message?: string; token?: string; data?: { responseCode?: number | string; verificationId?: string | number; verificationStatus?: string; authToken?: string | null; token?: string; timeout?: string | number; errorMessage?: string | null } | null };

const failed = () => new ApiError(502, "sms_failed", "Could not send the OTP. Please try again.");

async function call(method: string, path: string, query: Record<string, string>, token?: string): Promise<{ status: number; code: number; body: Reply }> {
  let res: Response;
  try {
    res = await fetch(`${API()}${path}?${new URLSearchParams(query)}`, { method, headers: { accept: "*/*", ...(token ? { authToken: token } : {}) }, cache: "no-store", signal: AbortSignal.timeout(12_000) });
  } catch (e) {
    console.error(`[sms] no answer from ${path}:`, (e as Error).name);
    throw failed();
  }
  const body = ((await res.json().catch(() => null)) ?? {}) as Reply;
  return { status: res.status, body, code: Number(body.data?.responseCode ?? body.responseCode ?? body.status ?? res.status) };
}

let saved: { token: string; for: string; until: number } | null = null;

async function authToken(fresh = false): Promise<string> {
  const k = keys();
  if (!k) {
    console.error("[sms] OTP_MODE=sms, but MESSAGECENTRAL_CUSTOMER_ID or MESSAGECENTRAL_PASSWORD is not set");
    throw failed();
  }
  if (!fresh && saved?.for === k.customerId && saved.until > Date.now()) return saved.token;
  const r = await call("GET", "/auth/v1/authentication/token", { customerId: k.customerId, key: Buffer.from(k.password).toString("base64"), scope: "NEW", country: "91" });
  const token = r.body.token || r.body.data?.authToken || r.body.data?.token;
  if (!token) {
    console.error("[sms] Message Central refused the login. Check MESSAGECENTRAL_CUSTOMER_ID and MESSAGECENTRAL_PASSWORD.", r.status, r.code, r.body.message ?? "");
    throw failed();
  }
  saved = { token, for: k.customerId, until: Date.now() + 30 * 60_000 };
  return token;
}

/** A token can end early: get a new one once. */
async function authed(method: string, path: string, query: Record<string, string>) {
  const r = await call(method, path, query, await authToken());
  return r.status === 401 || r.status === 403 ? call(method, path, query, await authToken(true)) : r;
}

/** Texts a new code to this number. The answer is Message Central's number for it, and the wait before the next one. */
export async function startSmsCode(phone: string, length: number): Promise<{ ref: string; waitSeconds: number }> {
  const r = await authed("POST", "/verification/v3/send", { countryCode: "91", flowType: "SMS", mobileNumber: phone, otpLength: String(length) });
  const ref = r.body.data?.verificationId;
  if (r.code === 506) throw new ApiError(429, "otp_cooldown", "Please wait 60s before asking for a new OTP", { retryAfter: 60 });
  if (r.code !== 200 || !ref) {
    // 800 and "balance" mean the prepaid money or the daily limit ran out.
    console.error("[sms] code not sent:", r.status, r.code, r.body.data?.errorMessage ?? r.body.message ?? "");
    throw failed();
  }
  return { ref: String(ref), waitSeconds: Math.min(300, Math.max(30, Number(r.body.data?.timeout) || 60)) };
}

export async function checkSmsCode(ref: string, code: string): Promise<"ok" | "wrong" | "expired" | "used"> {
  const r = await authed("GET", "/verification/v3/validateOtp", { verificationId: ref, code });
  if (r.code === 200 && r.body.data?.verificationStatus === "VERIFICATION_COMPLETED") return "ok";
  if (r.code === 702 || r.code === 700) return "wrong";
  if (r.code === 705 || r.code === 505) return "expired";
  if (r.code === 703) return "used";
  console.error("[sms] code not checked:", r.status, r.code, r.body.data?.errorMessage ?? r.body.message ?? "");
  throw new ApiError(502, "sms_failed", "Could not check the OTP. Please try again.");
}
