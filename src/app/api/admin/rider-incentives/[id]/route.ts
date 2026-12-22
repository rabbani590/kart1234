import { ok, route } from "@/server/http";
import { removeIncentive } from "@/server/rider-pay";
import { requireAdmin } from "@/server/staff";

// DELETE /api/admin/rider-incentives/:id - ends it; riders keep what they already earned
export const DELETE = route(async (req: Request, ctx: RouteContext<"/api/admin/rider-incentives/[id]">) => {
  await requireAdmin(req);
  await removeIncentive((await ctx.params).id);
  return ok({ ok: true });
});
