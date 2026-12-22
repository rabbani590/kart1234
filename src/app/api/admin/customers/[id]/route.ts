import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { customer } from "@/server/admin-reports";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/customers/:id -> profile, addresses and last 50 orders
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/customers/[id]">) => {
  await requireAdmin(req);
  return ok(await customer((await ctx.params).id));
});
