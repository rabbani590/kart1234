import type { NextRequest } from "next/server";
import { requireAdmin } from "@/server/staff";
import { int, ok, readJson, route } from "@/server/http";
import { addShopItem, listShopItems, localShop } from "@/server/shop-items";

// GET /api/admin/stores/:id/items?q=&section=&page=1&limit=200 -> a local shop's items, sections and type
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]/items">) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  const shop = await localShop((await ctx.params).id);
  return ok(await listShopItems(shop, { search: s.get("q"), section: s.get("section"), page: int(s.get("page"), "page", 1, 1000, 1), limit: int(s.get("limit"), "limit", 1, 1000, 200) }));
});

// POST /api/admin/stores/:id/items  { name, section, unit, price, mrp?, stock? or available?, icon?, description?, veg?, rx? }
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]/items">) => {
  await requireAdmin(req);
  return ok({ product: await addShopItem(await localShop((await ctx.params).id), await readJson(req), "admin") }, { status: 201 });
});
