import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { getOrder } from "@/server/orders";

// GET /api/orders/:id -> one order with live status
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]">) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  return ok({ order: await getOrder(u, id) });
});
