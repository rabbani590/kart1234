import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { sales } from "@/server/owner-shop";
import { requireOwner } from "@/server/owner";

// GET /api/owner/sales?days=7 -> totals, day by day, by payment type, top products (1 to 90 days, India time)
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  return ok(await sales(int(req.nextUrl.searchParams.get("days"), "days", 1, 90, 7), o.storeId));
});
