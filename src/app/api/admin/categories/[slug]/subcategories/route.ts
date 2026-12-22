import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { addSubcategory } from "@/server/admin-catalog";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/categories/:slug/subcategories  { name }
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/categories/[slug]/subcategories">) => {
  await requireAdmin(req);
  const { slug } = await ctx.params;
  return ok({ category: await addSubcategory(slug, await readJson(req)) }, { status: 201 });
});
