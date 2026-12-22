import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { editTown, removeTown } from "@/server/towns";

type Ctx = RouteContext<"/api/admin/areas/[id]">;

// PATCH /api/admin/areas/:id  (any of the fields of a new area)
export const PATCH = route(async (req: Request, ctx: Ctx) => {
  await requireAdmin(req);
  return ok({ area: await editTown((await ctx.params).id, await readJson(req)) });
});

// DELETE /api/admin/areas/:id - refused while a store or shop still delivers there
export const DELETE = route(async (req: Request, ctx: Ctx) => {
  await requireAdmin(req);
  await removeTown((await ctx.params).id);
  return ok({ ok: true });
});
