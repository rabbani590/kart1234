import type { NextRequest } from "next/server";
import { feesFor, storeState } from "@/lib/store-rules";
import { ok, route } from "@/server/http";
import { areaById } from "@/server/catalog";
import { getStore } from "@/server/db";
import { getSettings } from "@/server/settings";

// GET /api/store?areaId=vuyyuru -> open now?, hours, extra fees right now, zone paused?, phone numbers
export const GET = route(async (req: NextRequest) => {
  const now = Date.now();
  const s = await getSettings();
  const areaId = areaById(req.nextUrl.searchParams.get("areaId") ?? "")?.id ?? "vuyyuru";
  const recent = await getStore().ordersSince(now - 3600_000);
  return ok({
    ...storeState(s, now),
    areaId,
    zonePaused: !!s.zones[areaId]?.paused,
    fees: feesFor(s, areaId, now, recent),
    storePhone: s.storePhone,
    whatsapp: s.whatsapp,
    settings: { openHour: s.openHour, closeHour: s.closeHour, lateFrom: s.lateFrom, lateFee: s.lateFee, surgeOn: s.surgeOn, surgeFee: s.surgeFee, surgeReason: s.surgeReason, autoSurge: s.autoSurge, zones: s.zones, forceClosed: s.forceClosed },
  });
});
