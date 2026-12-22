import { ApiError, ok, readJson, route } from "@/server/http";
import { isMainShop, onlyAllowed, ownerSettingsBody, SHOP_SETTINGS } from "@/server/owner-powers";
import { storeStatus } from "@/server/owner-shop";
import { getSettings, updateSettings } from "@/server/settings";
import { requireOwner } from "@/server/owner";
import { setStoreClosed } from "@/server/stores";

// GET /api/owner/settings -> { settings, store: { open, closedBy, opensAt, closesAt } }  (store: the owner's own shop)
export const GET = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok({ settings: await getSettings(), store: await storeStatus(o.storeId) });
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
  onlyAllowed(body, SHOP_SETTINGS);
  if (typeof body.forceClosed !== "boolean") throw new ApiError(400, "bad_field", "forceClosed must be true or false.");
  await setStoreClosed(o.storeId, body.forceClosed);
  return ok({ settings: await getSettings(), store: await storeStatus(o.storeId) });
});
