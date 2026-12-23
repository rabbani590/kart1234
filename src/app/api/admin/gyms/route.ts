import { addGym, adminGyms, saveGroupPrice } from "@/server/gyms";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/gyms -> { price: { on, percent, maxDiscount, minOrder }, gyms: [{ id, name, code, active, members, orders, given }] }
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await adminGyms());
});

// POST /api/admin/gyms  { name, code } -> the same
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await addGym(await readJson(req)), { status: 201 });
});

// PATCH /api/admin/gyms  { on?, percent?, maxDiscount?, minOrder? } -> the same
export const PATCH = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await saveGroupPrice(await readJson(req)));
});
