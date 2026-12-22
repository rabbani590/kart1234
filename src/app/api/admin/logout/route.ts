import { ok, route } from "@/server/http";
import { staffLogout } from "@/server/staff";

// POST /api/admin/logout (admin and packers)
export const POST = route(async () => {
  await staffLogout();
  return ok({ ok: true });
});
