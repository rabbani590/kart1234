import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { dropPick, pickLunch } from "@/server/lunch";

type Ctx = RouteContext<"/api/lunch/[code]/picks">;

// PUT /api/lunch/:code/picks { items, name? } - my dishes, in place of what I picked before
export const PUT = route(async (req: Request, ctx: Ctx) => ok({ lunch: await pickLunch((await ctx.params).code, await requireUser(req), await readJson(req)) }));

// DELETE /api/lunch/:code/picks?person= - takes my dishes off, or for the starter anyone's
export const DELETE = route(async (req: Request, ctx: Ctx) => ok({ lunch: await dropPick((await ctx.params).code, await requireUser(req), new URL(req.url).searchParams.get("person")) }));
