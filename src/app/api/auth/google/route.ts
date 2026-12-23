import { ok, readJson, route } from "@/server/http";
import { setSessionCookie } from "@/server/auth";
import { googleLogin } from "@/server/google";

// POST /api/auth/google  { code, state, verifier }
// -> { needPhone: false, user, token } and the kart_session cookie, or
//    { needPhone: true, joinToken }: send joinToken along with POST /api/auth/verify-otp
export const POST = route(async (req: Request) => {
  const r = await googleLogin(req, await readJson(req));
  if (!r.needPhone) await setSessionCookie(r.token, r.expiresIn);
  return ok(r);
});
