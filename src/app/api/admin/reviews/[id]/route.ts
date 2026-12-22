import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { hideReview } from "@/server/reviews";
import { requireAdmin } from "@/server/staff";

// PATCH /api/admin/reviews/:id  { hidden } -> { review }  (hides the words from customers; the stars still count)
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/reviews/[id]">) => {
  await requireAdmin(req);
  return ok({ review: await hideReview((await ctx.params).id, (await readJson(req)).hidden) });
});
