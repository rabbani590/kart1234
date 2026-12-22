import { ok, readJson, route } from "@/server/http";
import { addCategory } from "@/server/admin-catalog";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/categories  { name, icon?, subcategories? }
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ category: await addCategory(await readJson(req)) }, { status: 201 });
});
