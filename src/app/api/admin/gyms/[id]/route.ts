import type { NextRequest } from "next/server";
import { editGym, removeGym } from "@/server/gyms";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// PATCH /api/admin/gyms/:id  { name?, active? } -> every gym, as GET /api/admin/gyms
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/gyms/[id]">) => {
  await requireAdmin(req);
  return ok(await editGym((await ctx.params).id, await readJson(req)));
});

// DELETE /api/admin/gyms/:id  members lose the group price; past orders keep their discount
export const DELETE = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/gyms/[id]">) => {
  await requireAdmin(req);
  return ok(await removeGym((await ctx.params).id));
});
