import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { ownerMoney, setShopPayout } from "@/server/shop-money";

// PUT /api/owner/money/payout  { upi?, holder?, account?, ifsc? } - where Pakkinti Basket pays the shop
export const PUT = route(async (req: Request) => {
  const { storeId } = await requireOwner(req);
  await setShopPayout(storeId, await readJson(req));
  return ok(await ownerMoney(storeId));
});
