import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { recordCash } from "@/server/khata";
import { requireOwner } from "@/server/owner";

// POST /api/owner/khata/:userId/payments  { amount }  (cash handed over at the store)
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/khata/[userId]/payments">) => {
  await requireOwner(req);
  return ok({ khata: await recordCash((await ctx.params).userId, await readJson(req)) }, { status: 201 });
});
