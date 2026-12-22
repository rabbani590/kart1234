import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { recordCash } from "@/server/khata";

// POST /api/admin/khata/:userId/payments  { amount }  (cash handed over at the store)
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/khata/[userId]/payments">) => {
  await requireAdmin(req);
  const { userId } = await ctx.params;
  return ok({ khata: await recordCash(userId, await readJson(req)) }, { status: 201 });
});
