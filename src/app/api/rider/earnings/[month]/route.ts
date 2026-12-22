import { ok, route } from "@/server/http";
import { earningsMonth } from "@/server/rider-pay";
import { requireRider } from "@/server/riders";

// GET /api/rider/earnings/2026-12 -> { month, total, ..., days, incentives }
export const GET = route(async (req: Request, ctx: RouteContext<"/api/rider/earnings/[month]">) =>
  ok(await earningsMonth(await requireRider(req), (await ctx.params).month)),
);
