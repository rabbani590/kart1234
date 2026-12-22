import type { NextRequest } from "next/server";
import { adminCustomers } from "@/server/admin-customers";
import { int, ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/customers?q=<phone, name or note>&group=all|new|regular|quiet|khata&sort=recent|spent|orders&limit=50&offset=0
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  return ok(
    await adminCustomers({
      search: s.get("q"),
      group: s.get("group") || "all",
      sort: s.get("sort") || "recent",
      limit: int(s.get("limit"), "limit", 1, 200, 50),
      offset: int(s.get("offset"), "offset", 0, 1_000_000, 0),
    }),
  );
});
