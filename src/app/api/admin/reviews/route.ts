import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { storeReviews } from "@/server/reviews";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/reviews?kind=product|store|rider&maxStars=3&limit=50&offset=0 -> { reviews, total }
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  return ok(await storeReviews({ kind: s.get("kind"), maxStars: int(s.get("maxStars"), "maxStars", 1, 5, 5), limit: int(s.get("limit"), "limit", 1, 200, 50), offset: int(s.get("offset"), "offset", 0, 1_000_000, 0) }));
});
