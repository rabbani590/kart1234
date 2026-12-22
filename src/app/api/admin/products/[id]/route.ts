import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { deleteProduct, editProduct } from "@/server/admin-catalog";
import { requireAdmin } from "@/server/staff";

type Ctx = RouteContext<"/api/admin/products/[id]">;

// PATCH /api/admin/products/:id  (any of name, brand, category, subcategory, unit, price, mrp, icon, description, tags, stock)
export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin(req);
  const id = int((await ctx.params).id, "id", 1, 10_000_000);
  return ok({ product: await editProduct(id, await readJson(req)) });
});

// DELETE /api/admin/products/:id - removes it from the shop
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  await requireAdmin(req);
  await deleteProduct(int((await ctx.params).id, "id", 1, 10_000_000));
  return ok({ ok: true });
});
