import { photoUrl } from "@/lib/partners";
import { ok, readJson, route } from "@/server/http";
import { saveShopPhoto } from "@/server/photos";
import { localShop } from "@/server/shop-items";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/stores/:id/photos  { data: base64 } -> { photo, url }, for a local shop's items, logo or photo
export const POST = route(async (req: Request, ctx: RouteContext<"/api/admin/stores/[id]/photos">) => {
  await requireAdmin(req);
  const shop = await localShop((await ctx.params).id);
  const photo = await saveShopPhoto(shop.id, (await readJson(req)).data);
  return ok({ photo, url: photoUrl(photo) }, { status: 201 });
});
