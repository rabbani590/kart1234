import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { setProductStock } from "@/server/admin-catalog";
import { requireStaff } from "@/server/staff";

// PUT /api/admin/products/:id/stock  { qty } - units on the shelf after a count (the admin for the main store, packers for their own)
export const PUT = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/products/[id]/stock">) => {
  const staff = await requireStaff(req);
  const id = int((await ctx.params).id, "id", 1, 10_000_000);
  return ok(await setProductStock(id, (await readJson(req)).qty, staff.storeId));
});
