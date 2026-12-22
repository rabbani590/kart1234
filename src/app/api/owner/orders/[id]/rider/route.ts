import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { assignRider } from "@/server/rider-orders";

// PUT /api/owner/orders/:id/rider  { riderId: "RD04" } or { riderId: null } to put it back on offer
export const PUT = route(async (req: Request, ctx: RouteContext<"/api/owner/orders/[id]/rider">) => {
  const o = await requireOwner(req);
  return ok({ order: await assignRider((await ctx.params).id, (await readJson(req)).riderId, o.storeId) });
});
