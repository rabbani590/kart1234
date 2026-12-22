import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { setOrderStatus } from "@/server/orders";
import { requireOwner } from "@/server/owner";

// POST /api/owner/orders/:id/status  { status: "accepted" | "picking" | "packed" | "out" | "delivered" } - forward only
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/orders/[id]/status">) => {
  const o = await requireOwner(req);
  const { id } = await ctx.params;
  return ok({ order: await setOrderStatus(id, (await readJson(req)).status, { id: "owner", role: "owner" }, o.storeId) });
});
