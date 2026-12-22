import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { updateKhata } from "@/server/khata";
import { requireOwner } from "@/server/owner";

// PATCH /api/owner/khata/:userId  { action?: "approve" | "pause" | "resume" | "close", limit? }
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/owner/khata/[userId]">) => {
  await requireOwner(req);
  return ok({ khata: await updateKhata((await ctx.params).userId, await readJson(req)) });
});
