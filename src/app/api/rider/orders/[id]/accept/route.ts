import { ok, route } from "@/server/http";
import { acceptOrder } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/accept - take a waiting order (409 taken if another rider was faster)
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/accept">) => {
  const rider = await requireRider(req);
  return ok({ order: await acceptOrder(rider, (await ctx.params).id) });
});
