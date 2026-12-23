import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { moneyOverview } from "@/server/shop-money";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/money?month=2026-12 - what shops and riders are owed now, and how the month's orders split up
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  return ok(await moneyOverview(req.nextUrl.searchParams.get("month")));
});
