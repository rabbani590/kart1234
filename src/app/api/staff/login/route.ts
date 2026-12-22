import { ok, readJson, route } from "@/server/http";
import { packerLogin } from "@/server/staff";

// POST /api/staff/login  { staffId: "PK01", pin: "1234" } -> { token, expiresIn, staff } + kart_staff cookie
export const POST = route(async (req: Request) => {
  const b = await readJson(req);
  return ok(await packerLogin(req, b.staffId, b.pin));
});
