import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { changeLunch } from "@/server/lunch";

// POST /api/lunch/:code/more-time - the starter gives everyone 15 more minutes
export const POST = route(async (req: Request, ctx: RouteContext<"/api/lunch/[code]/more-time">) => ok({ lunch: await changeLunch((await ctx.params).code, await requireUser(req), "more-time") }));
