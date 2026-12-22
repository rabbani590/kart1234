import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { answerRefund } from "@/server/owner-shop";
import { requireOwner } from "@/server/owner";

// POST /api/owner/orders/:id/issues/:issueId  { action: "approve" | "decline", amount? }
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/orders/[id]/issues/[issueId]">) => {
  const owner = await requireOwner(req);
  const { id, issueId } = await ctx.params;
  return ok({ order: await answerRefund(id, issueId, await readJson(req), owner.storeId) });
});
