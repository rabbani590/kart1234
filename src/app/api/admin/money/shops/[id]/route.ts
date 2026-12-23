import { ok, route } from "@/server/http";
import { shopMoney } from "@/server/shop-money";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/money/shops/:id - one local shop's earnings, payments and where to pay
export const GET = route(async (req: Request, ctx: RouteContext<"/api/admin/money/shops/[id]">) => {
  await requireAdmin(req);
  return ok(await shopMoney((await ctx.params).id.toUpperCase()));
});
