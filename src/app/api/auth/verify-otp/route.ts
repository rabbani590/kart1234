import { ok, readJson, route } from "@/server/http";
import { verifyOtp } from "@/server/otp";
import { createSessionToken, loginPhone, publicMe, setSessionCookie } from "@/server/auth";
import { passwordStep } from "@/server/passwords";
import { linkWaiting } from "@/server/identities";

// POST /api/auth/verify-otp  { phone, otp, otpToken, joinToken? }
// -> { user, isNew, linked, token, hasPassword, passwordToken? }  and sets the kart_session cookie
// joinToken links a Google or email login to this phone's account (src/server/identities.ts)
export const POST = route(async (req: Request) => {
  const body = await readJson(req);
  const phone = await verifyOtp(body.phone, body.otp ?? body.code, body.otpToken);
  const { user: found, isNew } = await loginPhone(phone);
  const { user, linked } = await linkWaiting(body.joinToken, found);
  const { token, maxAge } = createSessionToken(user.id);
  await setSessionCookie(token, maxAge);
  return ok({ user: await publicMe(user), isNew, linked, token, expiresIn: maxAge, ...(await passwordStep(user.id)) });
});
