import type { NextRequest } from "next/server";
import { ok, route, str } from "@/server/http";
import { requireUser } from "@/server/auth";
import { cancelOrder } from "@/server/orders";

// POST /api/orders/:id/cancel  { reason? }  (only before packing starts; paid orders refund to the Pakkinti wallet)
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/cancel">) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  return ok({ order: await cancelOrder(u, id, str(body?.reason, "reason", { max: 120, required: false }) || "Other") });
});
