// Sends text messages. Only a dummy provider for now: it prints the message in the
// server log. To go live, add a provider here (MSG91, Twilio, Fast2SMS...) and set
// OTP_MODE=sms so the code is no longer returned to the browser.

export type SmsResult = { ok: boolean; provider: string };

export async function sendSms(phone: string, text: string): Promise<SmsResult> {
  console.info(`[sms:dummy] to +91 ${phone}: ${text}`);
  return { ok: true, provider: "dummy" };
}

/** In demo mode the OTP comes back in the API response so anyone can log in. */
export const otpDemoMode = () => process.env.OTP_MODE !== "sms";
