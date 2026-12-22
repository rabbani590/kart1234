import { ok, route } from "@/server/http";
import { adminApplication, applicationForAdmin, deleteApplication } from "@/server/partners";
import { requireAdmin } from "@/server/staff";

type Ctx = RouteContext<"/api/admin/partners/[id]">;

export const GET = route(async (req: Request, ctx: Ctx) => {
  await requireAdmin(req);
  return ok({ application: adminApplication(await applicationForAdmin((await ctx.params).id)) });
});

// DELETE /api/admin/partners/:id: deletes the form, papers and bank details. An approved store or rider keeps working.
export const DELETE = route(async (req: Request, ctx: Ctx) => {
  await requireAdmin(req);
  await deleteApplication((await ctx.params).id);
  return ok({ ok: true });
});
