import { clientIp, ok, readJson, route } from "@/server/http";
import { sendOtp } from "@/server/otp";

// POST /api/auth/send-otp  { phone: "9876543210" }
// -> { otpToken, expiresIn, resendIn, demoOtp? }  (demoOtp only while SMS is a dummy)
export const POST = route(async (req: Request) => {
  const body = await readJson(req);
  return ok(await sendOtp(body.phone, clientIp(req)));
});
