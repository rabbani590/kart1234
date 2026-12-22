import { ok, route } from "@/server/http";
import { riderOrder } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// GET /api/rider/orders/:id - one of the rider's own orders
export const GET = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]">) => {
  const rider = await requireRider(req);
  return ok({ order: await riderOrder(rider, (await ctx.params).id) });
});
