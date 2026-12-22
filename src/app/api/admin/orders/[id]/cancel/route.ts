import type { NextRequest } from "next/server";
import { ok, route, str } from "@/server/http";
import { storeCancelOrder } from "@/server/orders";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/orders/:id/cancel  { reason? } - until the rider has it; paid orders refund to the wallet.
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/orders/[id]/cancel">) => {
  await requireAdmin(req);
  const { id } = await ctx.params;
  const b = await req.json().catch(() => ({}));
  return ok({ order: await storeCancelOrder(id, str(b?.reason, "reason", { max: 120, required: false }) || "Cancelled by the store") });
});
