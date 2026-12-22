import { ApiError, ok, readJson, route } from "@/server/http";
import { isMainShop, LOCAL_SHOP_SETTINGS, onlyAllowed, ownerSettingsBody, SHOP_SETTINGS } from "@/server/owner-powers";
import { storeStatus } from "@/server/owner-shop";
import { getSettings, updateSettings } from "@/server/settings";
import { requireOwner, type OwnerSession } from "@/server/owner";
import { setShopPictures } from "@/server/photos";
import { localShop } from "@/server/shop-items";
import { shopForOwner } from "@/server/shops";
import { editOwnShop, setStoreClosed } from "@/server/stores";

/** `shop` is there for local shops: their own hours and details, and what is still missing. */
async function ownerSettings(o: OwnerSession) {
  const [settings, store] = await Promise.all([getSettings(), storeStatus(o.storeId)]);
  return { settings, store, ...(o.storeKind ? { shop: await shopForOwner(await localShop(o.storeId)) } : {}) };
}

// GET /api/owner/settings -> { settings, store: { open, closedBy, opensAt, closesAt } }  (store: the owner's own shop)
export const GET = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok(await ownerSettings(o));
});

// PATCH /api/owner/settings  { forceClosed?, openHour?, closeHour?, surgeOn?, surgeReason?, zones?: { kankipadu: { paused } }, storePhone?, whatsapp? }
// Fee amounts are the admin's. Owners of other shops send only forceClosed (their own open/closed switch).
export const PATCH = route(async (req: Request) => {
  const o = await requireOwner(req);
  const body = await readJson(req);
  if (isMainShop(o.storeId)) {
    const settings = await updateSettings(ownerSettingsBody(body));
    return ok({ settings, store: await storeStatus(o.storeId) });
  }
  if (o.storeKind) {
    // Local shop: its own switch, hours, time to get ready, phone, address, licence number, logo and photo.
    const { forceClosed, logo, photo, ...rest } = onlyAllowed(body, LOCAL_SHOP_SETTINGS);
    if (forceClosed !== undefined && typeof forceClosed !== "boolean") throw new ApiError(400, "bad_field", "forceClosed must be true or false.");
    if (Object.keys(rest).length) await editOwnShop(o.storeId, rest);
    await setShopPictures(o.storeId, { logo, photo });
    if (forceClosed !== undefined) await setStoreClosed(o.storeId, forceClosed);
    return ok(await ownerSettings(o));
  }
  onlyAllowed(body, SHOP_SETTINGS);
  if (typeof body.forceClosed !== "boolean") throw new ApiError(400, "bad_field", "forceClosed must be true or false.");
  await setStoreClosed(o.storeId, body.forceClosed);
  return ok({ settings: await getSettings(), store: await storeStatus(o.storeId) });
});
