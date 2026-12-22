import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { customers } from "@/server/admin-reports";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/customers?q=<phone or name>&limit=50&offset=0
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  return ok(await customers({ search: s.get("q"), limit: int(s.get("limit"), "limit", 1, 200, 50), offset: int(s.get("offset"), "offset", 0, 1_000_000, 0) }));
});
