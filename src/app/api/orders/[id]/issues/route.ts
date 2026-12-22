import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { reportIssue } from "@/server/issues";

// POST /api/orders/:id/issues  { productId, qty?, kind: "missing"|"damaged"|"wrong"|"expired", note?, photo? }
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/issues">) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await reportIssue(u, id, await readJson(req)), { status: 201 });
});
