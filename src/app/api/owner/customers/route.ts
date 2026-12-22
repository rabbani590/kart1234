import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { ownerCustomers } from "@/server/owner-crm";

// GET /api/owner/customers?q=<phone, name or note>&group=all|new|regular|quiet|khata&sort=recent|spent|orders&limit=50&offset=0
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  const s = req.nextUrl.searchParams;
  return ok(
    await ownerCustomers({
      search: s.get("q"),
      group: s.get("group") || "all",
      sort: s.get("sort") || "recent",
      limit: int(s.get("limit"), "limit", 1, 200, 50),
      offset: int(s.get("offset"), "offset", 0, 1_000_000, 0),
      storeId: o.storeId,
    }),
  );
});
