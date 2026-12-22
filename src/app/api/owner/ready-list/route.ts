import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { searchReadyList } from "@/server/shop-items";

// GET /api/owner/ready-list?q=rice&page=1&limit=50 -> { items: [{ name, unit, price, mrp, icon, description }], total }
// Common products to copy from when adding an item. The prices are examples.
export const GET = route(async (req: NextRequest) => {
  await requireOwner(req);
  const s = req.nextUrl.searchParams;
  return ok(searchReadyList({ search: s.get("q"), page: int(s.get("page"), "page", 1, 1000, 1), limit: int(s.get("limit"), "limit", 1, 100, 50) }));
});
