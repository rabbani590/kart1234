import { ok, readJson, route } from "@/server/http";
import { replaceCatalog } from "@/server/admin-catalog";
import { catalog } from "@/server/catalog";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/catalog -> the admin's changes over the sample catalogue
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ catalog: (await catalog()).doc });
});

// PUT /api/admin/catalog  { edits, added, deleted, extraCategories, extraSubcategories, stock? }
// Replaces all changes at once (used by the web admin panel).
export const PUT = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ catalog: await replaceCatalog(await readJson(req)) });
});
