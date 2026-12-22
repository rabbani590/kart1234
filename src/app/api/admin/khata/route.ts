import { ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { listKhatas } from "@/server/khata";

// GET /api/admin/khata -> { khatas }  (requests waiting for approval first)
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ khatas: await listKhatas() });
});
