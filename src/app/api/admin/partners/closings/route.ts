import { ok, route } from "@/server/http";
import { listClosings } from "@/server/partner-closing";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/partners/closings -> { closings }: riders and stores who asked to be deleted
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ closings: await listClosings() });
});
