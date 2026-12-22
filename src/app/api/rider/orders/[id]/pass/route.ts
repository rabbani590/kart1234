import { ok, route } from "@/server/http";
import { passOrder } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/pass - refuse an offer, or give back an accepted order before pickup
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/pass">) => {
  const rider = await requireRider(req);
  await passOrder(rider, (await ctx.params).id);
  return ok({ ok: true });
});
