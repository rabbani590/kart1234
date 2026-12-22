import type { NextRequest } from "next/server";
import { MAX_ITEM_ID } from "@/lib/shops";
import { requireAdmin } from "@/server/staff";
import { int, ok, readJson, route } from "@/server/http";
import { deleteShopItem, editShopItem, localShop } from "@/server/shop-items";

type Ctx = RouteContext<"/api/admin/stores/[id]/items/[itemId]">;

// PATCH /api/admin/stores/:id/items/:itemId  (any of the fields of a new item, or approved: true for a medical shop's item)
export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin(req);
  const { id, itemId } = await ctx.params;
  return ok({ product: await editShopItem(await localShop(id), int(itemId, "itemId", 1, MAX_ITEM_ID), await readJson(req), "admin") });
});

// DELETE /api/admin/stores/:id/items/:itemId
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin(req);
  const { id, itemId } = await ctx.params;
  await deleteShopItem(await localShop(id), int(itemId, "itemId", 1, MAX_ITEM_ID));
  return ok({ ok: true });
});
