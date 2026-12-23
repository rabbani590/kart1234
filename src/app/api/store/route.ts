import type { NextRequest } from "next/server";
import { feesFor, storeState } from "@/lib/store-rules";
import { ok, route } from "@/server/http";
import { serviceAreas } from "@/lib/data/serviceability";
import { areaById } from "@/server/catalog";
import { addedAreas } from "@/server/areas";
import { getSettings, isBusy } from "@/server/settings";

// GET /api/store?areaId=katuru -> open now?, hours, extra fees right now, zone paused?, phone numbers
export const GET = route(async (req: NextRequest) => {
  const now = Date.now();
  const s = await getSettings();
  const areaId = areaById(req.nextUrl.searchParams.get("areaId") ?? "")?.id ?? serviceAreas[0].id;
  const busy = await isBusy(now);
  return ok({
    ...storeState(s, now),
    areaId,
    zonePaused: !!s.zones[areaId]?.paused,
    fees: feesFor(s, areaId, now, busy),
    busy, // the busy-hour fee applies, unless a surge fee is on
    addedAreas: await addedAreas(), // towns the admin added to the ones in the app
    storePhone: s.storePhone,
    whatsapp: s.whatsapp,
    pickup: { on: s.pickup, address: s.pickupAddress },
    settings: { openHour: s.openHour, closeHour: s.closeHour, lateFrom: s.lateFrom, lateFee: s.lateFee, surgeOn: s.surgeOn, surgeFee: s.surgeFee, surgeReason: s.surgeReason, autoSurge: s.autoSurge, zones: s.zones, forceClosed: s.forceClosed },
  });
});
