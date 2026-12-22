import { ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { ridersWithPay } from "@/server/rider-team";

// GET /api/owner/riders - who is online, their open orders, pay and store cash in hand
export const GET = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok({ riders: await ridersWithPay(o.storeId) });
});
