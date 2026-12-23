import { sendEmailCode } from "@/server/email-otp";
import { clientIp, ok, readJson, route } from "@/server/http";
import { requireIdentityLogin } from "@/server/identities";

// POST /api/auth/email/send  { email } -> { emailToken, expiresIn, resendIn }
export const POST = route(async (req: Request) => {
  requireIdentityLogin();
  return ok(await sendEmailCode((await readJson(req)).email, clientIp(req)));
});
