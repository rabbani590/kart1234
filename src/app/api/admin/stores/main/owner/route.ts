import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { setMainOwner } from "@/server/stores";

// POST /api/admin/stores/main/owner  { name, phone, password? } -> { store, password }
// Sets up (or replaces) the main store's owner login. The password is shown once (made up when
// left out), the owner picks their own at first login, and every phone with the old login is signed out.
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await setMainOwner(await readJson(req)), { status: 201 });
});
