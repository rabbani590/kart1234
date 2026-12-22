import { photoUrl } from "@/lib/partners";
import { ApiError, ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { saveShopPhoto } from "@/server/photos";

// POST /api/owner/photos  { data: base64 } -> { photo, url }
// Then send `photo` with an item (PATCH /api/owner/products/:id) or as logo or photo (PATCH /api/owner/settings).
export const POST = route(async (req: Request) => {
  const o = await requireOwner(req);
  if (!o.storeKind) throw new ApiError(403, "admin_only", "Photos of shared products are added by the admin.");
  const photo = await saveShopPhoto(o.storeId, (await readJson(req)).data);
  return ok({ photo, url: photoUrl(photo) }, { status: 201 });
});
