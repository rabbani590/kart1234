import type { NextRequest } from "next/server";
import { ApiError, ok, readJson, route } from "@/server/http";
import { setShopPictures } from "@/server/photos";
import { requireAdmin } from "@/server/staff";
import { adminView, editStore, storeById } from "@/server/stores";

// GET /api/admin/stores/:id -> { store }
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]">) => {
  await requireAdmin(req);
  const s = await storeById((await ctx.params).id);
  if (!s) throw new ApiError(404, "not_found", "No such store.");
  return ok({ store: adminView(s) });
});

// PATCH /api/admin/stores/:id  { name?, address?, phone?, areaIds?, active?, owner?: { name?, phone? } }, local shops also logo?, photo? (photo ids)
// active: false signs the owner out and gives the store's areas back to the main shop.
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]">) => {
  await requireAdmin(req);
  const { id } = await ctx.params;
  const { logo, photo, ...body } = await readJson(req);
  await setShopPictures(id, { logo, photo });
  return ok({ store: await editStore(id, body) });
});
