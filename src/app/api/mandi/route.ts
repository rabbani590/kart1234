import { connection } from "next/server";
import { ok, route } from "@/server/http";
import { mandiRates } from "@/server/mandi";

// GET /api/mandi -> wholesale rates the store typed for today and yesterday, ₹ per kg by product group
export const GET = route(async () => {
  await connection();
  return ok(await mandiRates());
});
