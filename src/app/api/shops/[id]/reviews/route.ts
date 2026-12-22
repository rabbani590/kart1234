import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { publicReviews } from "@/server/reviews";

// GET /api/shops/:id/reviews?limit=20&offset=0 -> { rating, ratingCount, stars, reviews, total }
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/shops/[id]/reviews">) => {
  const s = req.nextUrl.searchParams;
  return ok(await publicReviews("store", (await ctx.params).id.toUpperCase(), { limit: int(s.get("limit"), "limit", 1, 50, 20), offset: int(s.get("offset"), "offset", 0, 100_000, 0) }));
});
