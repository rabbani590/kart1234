import { currentUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { shopCoupons } from "@/server/coupons";

// GET /api/coupons -> { coupons } that work now; for a logged-in customer the ones they have used have used: true
export const GET = route(async (req: Request) => {
  const user = await currentUser(req);
  return ok({ coupons: await shopCoupons(user?.id) });
});
