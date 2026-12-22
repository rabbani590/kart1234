import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { storeReviews } from "@/server/reviews";

// GET /api/owner/reviews?kind=product|store|rider&maxStars=3&limit=50&offset=0 -> { reviews, total }  (this shop's orders only)
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  const s = req.nextUrl.searchParams;
  const { reviews, total } = await storeReviews({ kind: s.get("kind"), maxStars: int(s.get("maxStars"), "maxStars", 1, 5, 5), storeId: o.storeId, limit: int(s.get("limit"), "limit", 1, 200, 50), offset: int(s.get("offset"), "offset", 0, 1_000_000, 0) });
  return ok({ reviews, total });
});
