import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { shopList } from "@/server/shops";

// GET /api/shops?areaId=vuyyuru&kind=restaurant&q=biryani -> { kinds: [{ id, name, icon, count }], shops }
// Local shops delivering to the area, open ones first. q looks in shop names and item names.
export const GET = route(async (req: NextRequest) => {
  const s = req.nextUrl.searchParams;
  return ok(await shopList({ areaId: s.get("areaId"), kind: s.get("kind"), search: s.get("q")?.slice(0, 80) }));
});
