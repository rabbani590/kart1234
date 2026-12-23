import { currentUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { seeTogether } from "@/server/together";

// GET /api/together/:code - for anyone with the link: the area, when it closes and how many homes are in
export const GET = route(async (req: Request, ctx: RouteContext<"/api/together/[code]">) => ok({ group: await seeTogether((await ctx.params).code, await currentUser(req)) }));
