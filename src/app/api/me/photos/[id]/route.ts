import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { customerPhoto } from "@/server/complaints";
import { route } from "@/server/http";

// GET /api/me/photos/:id - a photo this customer sent with a complaint or a refund request
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/me/photos/[id]">) => {
  const u = await requireUser(req);
  return customerPhoto((await ctx.params).id, u.id);
});
