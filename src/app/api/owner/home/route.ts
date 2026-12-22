import { ok, route } from "@/server/http";
import { ownerHome } from "@/server/owner-shop";
import { requireOwner } from "@/server/owner";

// GET /api/owner/home -> open or closed, today's sales, open orders, low stock, what is waiting for an answer
export const GET = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok(await ownerHome(o.storeId));
});
