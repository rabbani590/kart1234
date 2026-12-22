import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { orderReview, saveOrderReview } from "@/server/reviews";

// GET /api/orders/:id/review -> { review }: what can be rated in this delivered order, with the stars already given
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/review">) => {
  const u = await requireUser(req);
  return ok({ review: await orderReview(u, (await ctx.params).id) });
});

// PUT /api/orders/:id/review  { products?: [{ productId, stars, text? }], store?: { stars, text? }, rider?: { stars, text? } } -> { review }
export const PUT = route(async (req: NextRequest, ctx: RouteContext<"/api/orders/[id]/review">) => {
  const u = await requireUser(req);
  return ok({ review: await saveOrderReview(u, (await ctx.params).id, await readJson(req)) });
});
