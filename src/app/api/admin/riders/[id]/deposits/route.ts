import { ok, readJson, route } from "@/server/http";
import { takeDeposit } from "@/server/riders";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/riders/:id/deposits  { amount } - cash the rider handed to the store
export const POST = route(async (req: Request, ctx: RouteContext<"/api/admin/riders/[id]/deposits">) => {
  const staff = await requireAdmin(req);
  return ok({ rider: await takeDeposit((await ctx.params).id.toUpperCase(), await readJson(req), staff.sub) }, { status: 201 });
});
