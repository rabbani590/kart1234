import { ok, readJson, route } from "@/server/http";
import { addRider, listRiders } from "@/server/riders";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/riders - with online state, location, open orders and store cash in hand
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ riders: await listRiders() });
});

// POST /api/admin/riders  { name, phone, vehicle?, pin } -> the new rider with their login ID
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ rider: await addRider(await readJson(req)) }, { status: 201 });
});
