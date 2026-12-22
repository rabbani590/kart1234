import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { salesReport } from "@/server/admin-reports";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/reports/sales?date=YYYY-MM-DD (India time; default today)
// -> online orders and counter bills for the day, totals by payment, items sold
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  return ok(await salesReport(req.nextUrl.searchParams.get("date")));
});
