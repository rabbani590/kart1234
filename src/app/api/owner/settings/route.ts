import { ok, readJson, route } from "@/server/http";
import { ownerSettingsBody } from "@/server/owner-powers";
import { storeStatus } from "@/server/owner-shop";
import { getSettings, updateSettings } from "@/server/settings";
import { requireOwner } from "@/server/owner";

// GET /api/owner/settings -> { settings, store: { open, closedBy, opensAt, closesAt } }
export const GET = route(async (req: Request) => {
  await requireOwner(req);
  return ok({ settings: await getSettings(), store: await storeStatus() });
});

// PATCH /api/owner/settings  { forceClosed?, openHour?, closeHour?, surgeOn?, surgeReason?, zones?: { kankipadu: { paused } }, storePhone?, whatsapp? }
// Fee amounts are the admin's.
export const PATCH = route(async (req: Request) => {
  await requireOwner(req);
  const settings = await updateSettings(ownerSettingsBody(await readJson(req)));
  return ok({ settings, store: await storeStatus() });
});
