import { setSessionCookie } from "@/server/auth";
import { verifyEmailCode } from "@/server/email-otp";
import { ok, readJson, route } from "@/server/http";
import { loginWithIdentity, requireIdentityLogin } from "@/server/identities";

// POST /api/auth/email/verify  { email, otp, emailToken } -> the same answers as POST /api/auth/google
export const POST = route(async (req: Request) => {
  requireIdentityLogin();
  const body = await readJson(req);
  const email = await verifyEmailCode(body.email, body.otp, body.emailToken);
  const r = await loginWithIdentity({ provider: "email", id: email, email });
  if (!r.needPhone) await setSessionCookie(r.token, r.expiresIn);
  return ok(r);
});
