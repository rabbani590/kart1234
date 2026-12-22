import { ok, route } from "@/server/http";
import { arrived } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/arrived - the rider is at the customer's door
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/arrived">) => {
  const rider = await requireRider(req);
  return ok({ order: await arrived(rider, (await ctx.params).id) });
});
