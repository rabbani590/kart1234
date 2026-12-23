import { currentUser } from "@/server/auth";
import { ok, route } from "@/server/http";
import { seeLunch } from "@/server/lunch";

// GET /api/lunch/:code?addressId= - for anyone with the link: the restaurant and the time; more for the people in it
export const GET = route(async (req: Request, ctx: RouteContext<"/api/lunch/[code]">) =>
  ok({ lunch: await seeLunch((await ctx.params).code, await currentUser(req), new URL(req.url).searchParams.get("addressId")) }));
