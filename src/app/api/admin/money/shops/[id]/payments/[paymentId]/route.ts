import { ok, route } from "@/server/http";
import { cancelShopPayment } from "@/server/shop-money";
import { requireAdmin } from "@/server/staff";

// DELETE /api/admin/money/shops/:id/payments/:paymentId - recorded by mistake; stays in the list as cancelled
export const DELETE = route(async (req: Request, ctx: RouteContext<"/api/admin/money/shops/[id]/payments/[paymentId]">) => {
  const staff = await requireAdmin(req);
  const { id, paymentId } = await ctx.params;
  return ok(await cancelShopPayment(id.toUpperCase(), paymentId, staff.sub));
});
