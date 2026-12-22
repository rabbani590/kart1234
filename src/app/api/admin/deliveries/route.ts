import { ok, route } from "@/server/http";
import { activeDeliveries } from "@/server/rider-orders";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/deliveries -> orders riders have right now, with live positions, for the admin's map
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ deliveries: await activeDeliveries() });
});
