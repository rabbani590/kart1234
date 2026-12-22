import type { NextRequest } from "next/server";
import { exportCsv } from "@/server/bulk";
import { ok, route } from "@/server/http";
import { localShop } from "@/server/shop-items";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/stores/:id/items/export -> { name, csv }: one local shop's items as a sheet
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]/items/export">) => {
  await requireAdmin(req);
  const shop = await localShop((await ctx.params).id);
  return ok({ name: `${shop.id}-items.csv`, csv: await exportCsv(shop.id) });
});
