import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { editProduct } from "@/server/admin-catalog";
import { isMainShop, onlyAllowed, OWNER_PRODUCT_FIELDS, SHOP_PRODUCT_FIELDS } from "@/server/owner-powers";
import { requireOwner } from "@/server/owner";

// PATCH /api/owner/products/:id  (any of price, mrp, stock, name, brand, unit, description, icon)
// Owners of other shops send only stock: prices and details are shared by every store.
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/products/[id]">) => {
  const o = await requireOwner(req);
  const id = int((await ctx.params).id, "id", 1, 10_000_000);
  const body = onlyAllowed(await readJson(req), isMainShop(o.storeId) ? OWNER_PRODUCT_FIELDS : SHOP_PRODUCT_FIELDS);
  return ok({ product: await editProduct(id, body, o.storeId) });
});
