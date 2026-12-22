import { ok, readJson, route } from "@/server/http";
import { ownerLogin } from "@/server/owner";

// POST /api/owner/login  { phone, password } -> { token, expiresIn, owner } + kart_owner cookie
export const POST = route(async (req: Request) => {
  const b = await readJson(req);
  return ok(await ownerLogin(req, b.phone, b.password));
});
