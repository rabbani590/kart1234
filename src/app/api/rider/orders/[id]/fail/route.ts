import { ok, readJson, route } from "@/server/http";
import { failDelivery } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/fail  { reason } - couldn't deliver; the bag goes back to the store
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/fail">) => {
  const rider = await requireRider(req);
  return ok({ order: await failDelivery(rider, (await ctx.params).id, (await readJson(req)).reason) });
});
