import { addCoupon, adminCoupons } from "@/server/coupons";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/coupons -> { coupons }, newest first, with how often each was used and what it gave away
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ coupons: await adminCoupons() });
});

// POST /api/admin/coupons  { code, kind: "flat"|"percent"|"free-delivery", value?, maxDiscount?, minOrder?, from?, until?, maxUses?, firstOrder?, active? } -> { coupon }
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ coupon: await addCoupon(await readJson(req)) }, { status: 201 });
});
