// Mock phone OTP auth. Swap these for real API calls (e.g. MSG91 / Firebase) later.

export const MOCK_OTP = "123456";
export const OTP_LENGTH = 6;
export const RESEND_SECONDS = 30;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Valid Indian mobile: 10 digits starting 6-9. */
export function isValidPhone(phone: string) {
  return /^[6-9]\d{9}$/.test(phone);
}

export async function sendOtp(phone: string): Promise<{ ok: boolean; error?: string }> {
  await wait(500);
  if (!isValidPhone(phone)) return { ok: false, error: "Enter a valid 10-digit mobile number" };
  return { ok: true };
}

export async function verifyOtp(phone: string, otp: string): Promise<{ ok: boolean; error?: string }> {
  await wait(500);
  if (!isValidPhone(phone)) return { ok: false, error: "Invalid mobile number" };
  if (otp !== MOCK_OTP) return { ok: false, error: "Incorrect OTP. Please try again." };
  return { ok: true };
}
