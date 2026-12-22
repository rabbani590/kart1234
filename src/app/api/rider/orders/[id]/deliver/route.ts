import { ok, readJson, route } from "@/server/http";
import { deliver } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// POST /api/rider/orders/:id/deliver  { code: "4821", collected?: "cash" | "upi", noCodeReason? }
// collected is needed for cash on delivery. noCodeReason replaces the code and is shown to the admin.
export const POST = route(async (req: Request, ctx: RouteContext<"/api/rider/orders/[id]/deliver">) => {
  const rider = await requireRider(req);
  return ok({ order: await deliver(rider, (await ctx.params).id, await readJson(req)) });
});
