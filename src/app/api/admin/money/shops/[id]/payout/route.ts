import { ok, readJson, route } from "@/server/http";
import { setShopPayout, shopMoney } from "@/server/shop-money";
import { requireAdmin } from "@/server/staff";

// PUT /api/admin/money/shops/:id/payout  { upi?, holder?, account?, ifsc? } - where the shop is paid
export const PUT = route(async (req: Request, ctx: RouteContext<"/api/admin/money/shops/[id]/payout">) => {
  await requireAdmin(req);
  const id = (await ctx.params).id.toUpperCase();
  await setShopPayout(id, await readJson(req));
  return ok(await shopMoney(id));
});
