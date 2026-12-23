import { requireUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { changeLunch } from "@/server/lunch";

// POST /api/lunch/:code/cancel - the starter calls it off
export const POST = route(async (req: Request, ctx: RouteContext<"/api/lunch/[code]/cancel">) => ok({ lunch: await changeLunch((await ctx.params).code, await requireUser(req), "cancel") }));
