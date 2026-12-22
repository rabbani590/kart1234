import { connection } from "next/server";
import { ok, route } from "@/server/http";
import { publicPromotions } from "@/server/promotions";

// GET /api/promotions -> { featured: { title, titleTe, productIds }, referral: { referrerReward, friendReward, minOrder } or null }
export const GET = route(async () => {
  await connection();
  return ok(await publicPromotions());
});
