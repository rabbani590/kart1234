import { ok, route } from "@/server/http";
import { pickUp } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/pickup - the rider has the bag; the customer sees "out for delivery"
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/pickup">) => {
  const rider = await requireRider(req);
  return ok({ order: await pickUp(rider, (await ctx.params).id) });
});
