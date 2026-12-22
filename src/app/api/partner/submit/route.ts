import { ok, readJson, route } from "@/server/http";
import { requireApplicant, submit } from "@/server/partners";

// POST /api/partner/submit  { consent: true }: sends the registration to the admin
export const POST = route(async (req: Request) => {
  const a = await requireApplicant(req);
  return ok({ application: await submit(a, (await readJson(req)).consent) });
});
