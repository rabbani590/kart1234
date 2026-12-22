import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { answerRefund } from "@/server/owner-shop";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/orders/:id/issues/:issueId  { action: "approve" | "decline", amount? } - any store's order
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/orders/[id]/issues/[issueId]">) => {
  await requireAdmin(req);
  const { id, issueId } = await ctx.params;
  return ok({ order: await answerRefund(id, issueId, await readJson(req)) });
});
