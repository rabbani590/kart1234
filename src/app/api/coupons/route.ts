import { COUPONS } from "@/lib/checkout/coupons";
import { ok } from "@/server/http";

// GET /api/coupons
export async function GET() {
  return ok({ coupons: COUPONS });
}
