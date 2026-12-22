import { ok, readJson, route } from "@/server/http";
import { updateStock } from "@/server/owner-shop";
import { requireOwner } from "@/server/owner";

// POST /api/owner/stock  { items: [{ productId, qty }] } after a count, or [{ productId, add }] for new units
export const POST = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok({ stock: await updateStock(await readJson(req), o.storeId) });
});
