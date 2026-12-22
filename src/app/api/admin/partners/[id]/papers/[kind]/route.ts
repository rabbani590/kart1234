import { route } from "@/server/http";
import { applicationForAdmin, paperFile } from "@/server/partners";
import { photoResponse } from "@/server/photos";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/partners/:id/papers/:kind -> the picture itself, for the admin only
export const GET = route(async (req: Request, ctx: RouteContext<"/api/admin/partners/[id]/papers/[kind]">) => {
  await requireAdmin(req);
  const { id, kind } = await ctx.params;
  return photoResponse(await paperFile(await applicationForAdmin(id), kind), "private, no-store");
});
