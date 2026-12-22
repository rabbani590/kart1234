import { ok, readJson, route } from "@/server/http";
import { adminPromotions, savePromotions } from "@/server/promotions";
import { referralReport } from "@/server/referrals";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/promotions -> { featured, referral, codesShown, referrals: { total, rewarded, paid, latest } }
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  const [p, referrals] = await Promise.all([adminPromotions(), referralReport()]);
  return ok({ ...p, referrals });
});

// PATCH /api/admin/promotions  { featured?: { title?, titleTe?, ids? }, referral?: { on?, referrerReward?, friendReward?, minOrder? } }
export const PATCH = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await savePromotions(await readJson(req)));
});
