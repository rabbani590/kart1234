import { ok, route } from "@/server/http";
import { dashboard } from "@/server/admin-reports";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/dashboard -> today's orders and sales, open orders, low stock, customer count
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await dashboard());
});
