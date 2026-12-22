import { MAX_ITEM_ID } from "@/lib/shops";
import { deleteShopItem, editShopItem, localShop } from "@/server/shop-items";
import type { NextRequest } from "next/server";
import { ApiError, int, ok, readJson, route } from "@/server/http";
import { editProduct } from "@/server/admin-catalog";
import { deleteBranchProduct, editBranchProduct } from "@/server/branch-catalog";
import { isMainShop, onlyAllowed, OWNER_PRODUCT_FIELDS } from "@/server/owner-powers";
import { requireOwner } from "@/server/owner";

// PATCH /api/owner/products/:id  (any of price, mrp, stock, name, brand, unit, description, icon)
// A branch's owner changes price, mrp, stock and hidden of a shared product, for their own areas only
// (price: null goes back to the shared price), and everything about a product only they sell.
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/products/[id]">) => {
  const o = await requireOwner(req);
  const id = int((await ctx.params).id, "id", 1, MAX_ITEM_ID);
  if (o.storeKind) return ok({ product: await editShopItem(await localShop(o.storeId), id, await readJson(req)) });
  if (!isMainShop(o.storeId)) return ok({ product: await editBranchProduct(o.storeId, id, await readJson(req)) });
  const body = onlyAllowed(await readJson(req), OWNER_PRODUCT_FIELDS);
  return ok({ product: await editProduct(id, body, o.storeId) });
});

// DELETE /api/owner/products/:id  (a local shop's items and a branch's own products: the shared ones are the admin's)
export const DELETE = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/products/[id]">) => {
  const o = await requireOwner(req);
  const id = int((await ctx.params).id, "id", 1, MAX_ITEM_ID);
  if (o.storeKind) await deleteShopItem(await localShop(o.storeId), id);
  else if (!isMainShop(o.storeId)) await deleteBranchProduct(o.storeId, id);
  else throw new ApiError(403, "admin_only", "Only the store admin can remove products, because they are shared by every store.");
  return ok({ ok: true });
});
