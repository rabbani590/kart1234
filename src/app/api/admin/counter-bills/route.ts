import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { createCounterBill } from "@/server/counter";
import { getStore } from "@/server/db";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/counter-bills?since=<ms>&until=<ms>&limit=100 -> walk-in bills, newest first
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  return ok({
    bills: await getStore().counterBills({
      since: s.get("since") ? int(s.get("since"), "since", 0, Number.MAX_SAFE_INTEGER) : undefined,
      until: s.get("until") ? int(s.get("until"), "until", 0, Number.MAX_SAFE_INTEGER) : undefined,
      limit: int(s.get("limit"), "limit", 1, 1000, 100),
    }),
  });
});

// POST /api/admin/counter-bills  { lines: [{productId, qty}], discount?, payment: "Cash"|"UPI"|"Card", customer? }
// Prices come from the catalogue; the units come off the shelf stock.
export const POST = route(async (req: NextRequest) => {
  const admin = await requireAdmin(req);
  return ok({ bill: await createCounterBill(await readJson(req), admin.name) }, { status: 201 });
});
