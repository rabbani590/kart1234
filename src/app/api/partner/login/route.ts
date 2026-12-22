import { ok, readJson, route } from "@/server/http";
import { applicantLogin } from "@/server/partners";

// POST /api/partner/login  { phone, password } -> { token, application }: open a registration again
export const POST = route(async (req: Request) => {
  const b = await readJson(req);
  return ok(await applicantLogin(req, b.phone, b.password));
});
