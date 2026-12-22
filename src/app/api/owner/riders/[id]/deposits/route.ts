import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { takeDeposit } from "@/server/riders";

// POST /api/owner/riders/:id/deposits  { amount } - the rider hands collected cash to the store
export const POST = route(async (req: Request, ctx: RouteContext<"/api/owner/riders/[id]/deposits">) => {
  await requireOwner(req);
  return ok({ rider: await takeDeposit((await ctx.params).id.toUpperCase(), await readJson(req), "owner") }, { status: 201 });
});
