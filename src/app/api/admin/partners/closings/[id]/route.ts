import { ok, route } from "@/server/http";
import { completeClosing } from "@/server/partner-closing";
import { requireAdmin } from "@/server/staff";

// DELETE /api/admin/partners/closings/:id: deletes that rider's or store's login, details, papers and bank details
export const DELETE = route(async (req: Request, ctx: RouteContext<"/api/admin/partners/closings/[id]">) => {
  await requireAdmin(req);
  await completeClosing((await ctx.params).id);
  return ok({ ok: true });
});
