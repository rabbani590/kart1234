import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { endTogether } from "@/server/together";

// POST /api/together/:code/close - the starter closes it before the time is over
export const POST = route(async (req: Request, ctx: RouteContext<"/api/together/[code]/close">) => ok({ group: await endTogether((await ctx.params).code, await requireUser(req)) }));
