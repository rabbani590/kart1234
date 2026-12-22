import { ok, readJson, route } from "@/server/http";
import { adminLogin } from "@/server/staff";

// POST /api/admin/login  { email, password } -> { token, expiresIn, staff } + kart_staff cookie
export const POST = route(async (req: Request) => {
  const b = await readJson(req);
  return ok(await adminLogin(req, b.email, b.password));
});
