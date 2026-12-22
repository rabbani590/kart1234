import type { NextRequest } from "next/server";
import { ApiError, ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { adminView, editStore, storeById } from "@/server/stores";

// GET /api/admin/stores/:id -> { store }
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]">) => {
  await requireAdmin(req);
  const s = await storeById((await ctx.params).id);
  if (!s) throw new ApiError(404, "not_found", "No such store.");
  return ok({ store: adminView(s) });
});

// PATCH /api/admin/stores/:id  { name?, address?, phone?, areaIds?, active?, owner?: { name?, phone? } }
// active: false signs the owner out and gives the store's areas back to the main shop.
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]">) => {
  await requireAdmin(req);
  return ok({ store: await editStore((await ctx.params).id, await readJson(req)) });
});
