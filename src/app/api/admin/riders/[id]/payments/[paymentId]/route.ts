import { ok, route } from "@/server/http";
import { cancelPayment } from "@/server/rider-pay";
import { requireAdmin } from "@/server/staff";

// DELETE /api/admin/riders/:id/payments/:paymentId - recorded by mistake; stays in the list as cancelled
export const DELETE = route(async (req: Request, ctx: RouteContext<"/api/admin/riders/[id]/payments/[paymentId]">) => {
  const staff = await requireAdmin(req);
  const { id, paymentId } = await ctx.params;
  return ok(await cancelPayment(id.toUpperCase(), paymentId, staff.sub));
});
