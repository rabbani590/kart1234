import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { ownerOrder } from "@/server/owner-shop";
import { requireOwner } from "@/server/owner";

// GET /api/owner/orders/:id -> { order, customer: { id, name, phone } }
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/orders/[id]">) => {
  const o = await requireOwner(req);
  return ok(await ownerOrder((await ctx.params).id, o.storeId));
});
