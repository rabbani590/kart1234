import type { NextRequest } from "next/server";
import { deleteCoupon, editCoupon } from "@/server/coupons";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// PATCH /api/admin/coupons/:code  any of the POST fields except code; null clears a date or limit -> { coupon }
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/coupons/[code]">) => {
  await requireAdmin(req);
  return ok({ coupon: await editCoupon((await ctx.params).code.toUpperCase(), await readJson(req)) });
});

// DELETE /api/admin/coupons/:code -> { ok }  (orders that used it keep their discount)
export const DELETE = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/coupons/[code]">) => {
  await requireAdmin(req);
  await deleteCoupon((await ctx.params).code.toUpperCase());
  return ok({ ok: true });
});
