import { ok, readJson, route } from "@/server/http";
import { verifyOtp } from "@/server/otp";
import { createSessionToken, loginPhone, publicUser, setSessionCookie } from "@/server/auth";

// POST /api/auth/verify-otp  { phone, otp, otpToken }
// -> { user, isNew, token }  and sets the kart_session cookie
export const POST = route(async (req: Request) => {
  const body = await readJson(req);
  const phone = verifyOtp(body.phone, body.otp ?? body.code, body.otpToken);
  const { user, isNew } = await loginPhone(phone);
  const { token, maxAge } = createSessionToken(user.id);
  await setSessionCookie(token, maxAge);
  return ok({ user: publicUser(user), isNew, token, expiresIn: maxAge });
});
