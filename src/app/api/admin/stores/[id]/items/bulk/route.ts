import type { NextRequest } from "next/server";
import { saveBulk } from "@/server/bulk";
import { ok, readJson, route } from "@/server/http";
import { localShop } from "@/server/shop-items";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/stores/:id/items/bulk  same body as /api/owner/products/bulk, for one local shop
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]/items/bulk">) => {
  await requireAdmin(req);
  return ok(await saveBulk((await localShop((await ctx.params).id)).id, await readJson(req), "admin"));
});
