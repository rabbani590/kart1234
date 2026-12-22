import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { riderPay } from "@/server/rider-pay";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/riders/:id/pay?month=2026-12 - months, one month day by day, payments, and what is owed
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/riders/[id]/pay">) => {
  await requireAdmin(req);
  return ok(await riderPay((await ctx.params).id.toUpperCase(), req.nextUrl.searchParams.get("month")));
});
