import type { NextRequest } from "next/server";
import { ok, readJson, route, str } from "@/server/http";
import { adminComing, setDayOff } from "@/server/repeats";
import { requireAdmin } from "@/server/staff";
import { MAIN_STORE } from "@/server/store/types";

// PUT /api/admin/coming/2026-12-25  { off: true | false, storeId? }
export const PUT = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/coming/[date]">) => {
  await requireAdmin(req);
  const body = await readJson(req);
  const storeId = str(body.storeId, "storeId", { max: 10, required: false }) || MAIN_STORE;
  await setDayOff(storeId, (await ctx.params).date, body.off);
  return ok(await adminComing(storeId));
});
