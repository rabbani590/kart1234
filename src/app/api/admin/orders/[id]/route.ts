import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { storeOrder } from "@/server/orders";
import { requireStaff } from "@/server/staff";

// GET /api/admin/orders/:id
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/orders/[id]">) => {
  const staff = await requireStaff(req);
  const { id } = await ctx.params;
  return ok({ order: await storeOrder(id, staff.storeId) });
});
