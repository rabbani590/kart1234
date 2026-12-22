import { ok, readJson, route } from "@/server/http";
import { addPacker, allPackers, packerView } from "@/server/packers";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/packers -> { packers }  (the packers the admin added)
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ packers: (await allPackers()).map(packerView) });
});

// POST /api/admin/packers  { name, pin, storeId? } -> { packer } with the staff ID they log in with
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ packer: await addPacker(await readJson(req)) }, { status: 201 });
});
