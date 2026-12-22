import { ok, readJson, route } from "@/server/http";
import { editRider } from "@/server/riders";
import { requireAdmin } from "@/server/staff";

// PATCH /api/admin/riders/:id  { name?, phone?, vehicle?, pin?, active? } - a new PIN or active=false logs the rider out
export const PATCH = route(async (req: Request, ctx: RouteContext<"/api/admin/riders/[id]">) => {
  await requireAdmin(req);
  return ok({ rider: await editRider((await ctx.params).id.toUpperCase(), await readJson(req)) });
});
