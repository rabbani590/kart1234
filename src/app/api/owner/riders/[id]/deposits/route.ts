import { getStore } from "@/server/db";
import { ApiError, ok, readJson, route } from "@/server/http";
import { storeIdOf } from "@/server/store/types";
import { requireOwner } from "@/server/owner";
import { takeDeposit } from "@/server/riders";

// POST /api/owner/riders/:id/deposits  { amount } - the rider hands collected cash to the store
export const POST = route(async (req: Request, ctx: RouteContext<"/api/owner/riders/[id]/deposits">) => {
  const o = await requireOwner(req);
  const id = (await ctx.params).id.toUpperCase();
  const r = await getStore().rider(id);
  if (!r || storeIdOf(r) !== o.storeId) throw new ApiError(404, "not_found", "Rider not found.");
  return ok({ rider: await takeDeposit(id, await readJson(req), "owner") }, { status: 201 });
});
