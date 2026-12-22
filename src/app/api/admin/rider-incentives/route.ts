import { ok, readJson, route } from "@/server/http";
import { addIncentive, listIncentives } from "@/server/rider-pay";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/rider-incentives - the trip targets running now (none until the admin adds one)
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ incentives: await listIncentives() });
});

// POST /api/admin/rider-incentives  { per: day|week|month, trips, amount }
export const POST = route(async (req: Request) => {
  const staff = await requireAdmin(req);
  return ok({ incentive: await addIncentive(await readJson(req), staff.sub) }, { status: 201 });
});
