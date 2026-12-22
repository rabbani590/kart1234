import { ok, readJson, route } from "@/server/http";
import { getSettings, updateSettings } from "@/server/settings";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/settings -> hours, fees, zones, phone numbers
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ settings: await getSettings() });
});

// PATCH /api/admin/settings  { openHour?, closeHour?, forceClosed?, surgeOn?, surgeFee?, surgeReason?, autoSurge?,
//                              lateFrom?, lateFee?, zones?: { kankipadu: { paused?, fee? } }, storePhone?, whatsapp? }
export const PATCH = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ settings: await updateSettings(await readJson(req)) });
});
