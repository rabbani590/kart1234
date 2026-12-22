import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { trackRider } from "@/server/rider-orders";

// GET /api/orders/:id/rider -> { assigned, stage, rider, location } for the customer's tracking map
export const GET = route(async (req: Request, ctx: RouteContext<"/api/orders/[id]/rider">) => {
  const user = await requireUser(req);
  return ok(await trackRider(user, (await ctx.params).id));
});
