import { setSessionCookie } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { passwordLogin } from "@/server/passwords";

// POST /api/auth/password  { login: phone or email, password } -> { user, token } and the kart_session cookie
export const POST = route(async (req: Request) => {
  const r = await passwordLogin(req, await readJson(req));
  await setSessionCookie(r.token, r.expiresIn);
  return ok(r);
});
