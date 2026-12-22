import { ok, route } from "@/server/http";
import { reachedStore } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/at-store - the rider is at the store
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/at-store">) => {
  const rider = await requireRider(req);
  return ok({ order: await reachedStore(rider, (await ctx.params).id) });
});
