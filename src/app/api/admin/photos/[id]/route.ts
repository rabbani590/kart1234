import type { NextRequest } from "next/server";
import { customerPhoto } from "@/server/complaints";
import { route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/photos/:id - a photo a customer sent with a complaint or a refund request
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/photos/[id]">) => {
  await requireAdmin(req);
  return customerPhoto((await ctx.params).id);
});
