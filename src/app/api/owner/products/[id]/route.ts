import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { editProduct } from "@/server/admin-catalog";
import { onlyAllowed, OWNER_PRODUCT_FIELDS } from "@/server/owner-powers";
import { requireOwner } from "@/server/owner";

// PATCH /api/owner/products/:id  (any of price, mrp, stock, name, brand, unit, description, icon)
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/products/[id]">) => {
  await requireOwner(req);
  const id = int((await ctx.params).id, "id", 1, 10_000_000);
  return ok({ product: await editProduct(id, onlyAllowed(await readJson(req), OWNER_PRODUCT_FIELDS)) });
});
