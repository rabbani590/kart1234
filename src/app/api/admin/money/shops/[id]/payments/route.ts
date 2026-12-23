import { ok, readJson, route } from "@/server/http";
import { recordShopPayment } from "@/server/shop-money";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/money/shops/:id/payments  { amount, direction: to_shop|from_shop, method: cash|upi|bank, note? } - a record only; no money moves
export const POST = route(async (req: Request, ctx: RouteContext<"/api/admin/money/shops/[id]/payments">) => {
  const staff = await requireAdmin(req);
  return ok(await recordShopPayment((await ctx.params).id.toUpperCase(), await readJson(req), staff.sub), { status: 201 });
});
