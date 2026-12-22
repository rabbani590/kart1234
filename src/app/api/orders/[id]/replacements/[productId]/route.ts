import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { MAX_LINE_ID } from "@/lib/shops";
import { requireUser } from "@/server/auth";
import { answerReplacement } from "@/server/packing";

// POST /api/orders/:id/replacements/:productId  { approve: true | false }
// The customer's answer to a replacement the packer offered.
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/replacements/[productId]">) => {
  const user = await requireUser(req);
  const { id, productId } = await ctx.params;
  return ok({ order: await answerReplacement(user, id, int(productId, "productId", 1, MAX_LINE_ID), (await readJson(req)).approve) });
});
