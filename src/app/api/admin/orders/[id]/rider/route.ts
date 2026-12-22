import { ok, readJson, route } from "@/server/http";
import { assignRider } from "@/server/rider-orders";
import { requireAdmin } from "@/server/staff";

// PUT /api/admin/orders/:id/rider  { riderId: "RD04" } or { riderId: null } to put it back on offer
export const PUT = route(async (req: Request, ctx: RouteContext<"/api/admin/orders/[id]/rider">) => {
  await requireAdmin(req);
  return ok({ order: await assignRider((await ctx.params).id, (await readJson(req)).riderId) });
});
