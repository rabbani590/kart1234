import { COUPONS } from "@/lib/checkout/coupons";
import { currentUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { usedCoupons } from "@/server/orders";

// GET /api/coupons -> { coupons }; for a logged-in customer the ones they have used have used: true
export const GET = route(async (req: Request) => {
  const user = await currentUser(req);
  const used = user ? await usedCoupons(user.id) : null;
  return ok({ coupons: COUPONS.map((c) => (used?.has(c.code) ? { ...c, used: true } : c)) });
});
