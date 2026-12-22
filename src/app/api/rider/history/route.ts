import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { history } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// GET /api/rider/history?limit=50&offset=0 - delivered orders, newest first
export const GET = route(async (req: NextRequest) => {
  const rider = await requireRider(req);
  const s = req.nextUrl.searchParams;
  return ok({ orders: await history(rider, { limit: int(s.get("limit"), "limit", 1, 100, 50), offset: int(s.get("offset"), "offset", 0, 1_000_000, 0) }) });
});
