import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { updateKhata } from "@/server/khata";

// PATCH /api/admin/khata/:userId  { action?: "approve" | "pause" | "resume" | "close", limit? }
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/khata/[userId]">) => {
  await requireAdmin(req);
  const { userId } = await ctx.params;
  return ok({ khata: await updateKhata(userId, await readJson(req)) });
});
