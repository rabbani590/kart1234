import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { skipDay } from "@/server/repeats";

// PUT /api/me/repeats/:id/days/2026-12-25  { skip: true | false }
export const PUT = route(async (req: NextRequest, ctx: RouteContext<"/api/me/repeats/[id]/days/[date]">) => {
  const u = await requireUser(req);
  const { id, date } = await ctx.params;
  return ok({ repeat: await skipDay(u, id, date, (await readJson(req)).skip) });
});
