import { requireUser, setSessionCookie } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { savePassword } from "@/server/passwords";

// POST /api/me/password  { password, passwordToken } -> { token }: other logins end when a password is replaced
export const POST = route(async (req: Request) => {
  const r = await savePassword(await requireUser(req), await readJson(req));
  await setSessionCookie(r.token, r.expiresIn);
  return ok(r);
});
