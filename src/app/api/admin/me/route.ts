import { ok, route } from "@/server/http";
import { currentStaff } from "@/server/staff";

// GET /api/admin/me -> { staff } or { staff: null }
export const GET = route(async (req: Request) => {
  const s = await currentStaff(req);
  return ok({ staff: s ? { id: s.sub, name: s.name, role: s.role, ...(s.storeId && { storeId: s.storeId }) } : null });
});
