import { ok, readJson, route } from "@/server/http";
import { applicantView, requireApplicant, saveDetails, withdraw } from "@/server/partners";

// GET /api/partner/me -> { application }
export const GET = route(async (req: Request) => ok({ application: applicantView(await requireApplicant(req)) }));

// PATCH /api/partner/me  any of the form's fields: saves what is filled in so far
export const PATCH = route(async (req: Request) => {
  const a = await requireApplicant(req);
  return ok({ application: await saveDetails(a, await readJson(req)) });
});

// DELETE /api/partner/me: deletes the registration and every photo in it (not after approval)
export const DELETE = route(async (req: Request) => {
  await withdraw(await requireApplicant(req));
  return ok({ ok: true });
});
