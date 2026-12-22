import { MAX_ITEM_ID } from "@/lib/shops";
import { deleteShopItem, editShopItem, localShop } from "@/server/shop-items";
import type { NextRequest } from "next/server";
import { ApiError, int, ok, readJson, route } from "@/server/http";
import { editProduct } from "@/server/admin-catalog";
import { isMainShop, onlyAllowed, OWNER_PRODUCT_FIELDS, SHOP_PRODUCT_FIELDS } from "@/server/owner-powers";
import { requireOwner } from "@/server/owner";

// PATCH /api/owner/products/:id  (any of price, mrp, stock, name, brand, unit, description, icon)
// Owners of other shops send only stock: prices and details are shared by every store.
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/products/[id]">) => {
  const o = await requireOwner(req);
  const id = int((await ctx.params).id, "id", 1, MAX_ITEM_ID);
  if (o.storeKind) return ok({ product: await editShopItem(await localShop(o.storeId), id, await readJson(req)) });
  const body = onlyAllowed(await readJson(req), isMainShop(o.storeId) ? OWNER_PRODUCT_FIELDS : SHOP_PRODUCT_FIELDS);
  return ok({ product: await editProduct(id, body, o.storeId) });
});

// DELETE /api/owner/products/:id  (local shops only: the shared products are the admin's)
export const DELETE = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/products/[id]">) => {
  const o = await requireOwner(req);
  if (!o.storeKind) throw new ApiError(403, "admin_only", "Only the store admin can remove products, because they are shared by every store.");
  await deleteShopItem(await localShop(o.storeId), int((await ctx.params).id, "id", 1, MAX_ITEM_ID));
  return ok({ ok: true });
});
