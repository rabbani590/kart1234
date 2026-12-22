import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { storeOrders } from "@/server/orders";
import { requireOwner } from "@/server/owner";

// GET /api/owner/orders?status=open|new|accepted|picking|packed|out|delivered|cancelled&since=<ms>&limit=50&offset=0
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  const s = req.nextUrl.searchParams;
  return ok(
    await storeOrders({
      status: s.get("status"),
      since: s.get("since") ? int(s.get("since"), "since", 0, Number.MAX_SAFE_INTEGER) : undefined,
      limit: int(s.get("limit"), "limit", 1, 200, 50),
      offset: int(s.get("offset"), "offset", 0, 1_000_000, 0),
      storeId: o.storeId,
    }),
  );
});
