import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { comingDays, setDayOff } from "@/server/repeats";

// PUT /api/owner/coming/2026-12-25  { off: true | false } - no daily deliveries or tiffins from this store on that day
export const PUT = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/coming/[date]">) => {
  const o = await requireOwner(req);
  await setDayOff(o.storeId, (await ctx.params).date, (await readJson(req)).off);
  return ok({ days: await comingDays({ storeId: o.storeId }) });
});
