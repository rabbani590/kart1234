import type { NextRequest } from "next/server";
import { ok, readJson, route, str } from "@/server/http";
import { storeCancelOrder } from "@/server/orders";
import { requireOwner } from "@/server/owner";

// POST /api/owner/orders/:id/cancel  { reason } - until the rider has it; paid orders refund to the wallet.
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/orders/[id]/cancel">) => {
  const o = await requireOwner(req);
  const { id } = await ctx.params;
  return ok({ order: await storeCancelOrder(id, str((await readJson(req)).reason, "reason", { max: 120 }), o.storeId) });
});
