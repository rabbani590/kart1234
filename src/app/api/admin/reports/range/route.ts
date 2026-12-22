import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { report } from "@/server/reports";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/reports/range?from=YYYY-MM-DD&to=YYYY-MM-DD (India time, both days included; default the last 7 days)
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  const s = req.nextUrl.searchParams;
  return ok(await report({ from: s.get("from"), to: s.get("to") }));
});
