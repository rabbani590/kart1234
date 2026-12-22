import type { NextRequest } from "next/server";
import { adminComplaint, adminReply } from "@/server/complaints";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/complaints/:id -> { complaint }
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/complaints/[id]">) => {
  await requireAdmin(req);
  return ok({ complaint: await adminComplaint((await ctx.params).id) });
});

// POST /api/admin/complaints/:id  { text?, close? } - an answer, closing it, or both
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/complaints/[id]">) => {
  await requireAdmin(req);
  return ok({ complaint: await adminReply((await ctx.params).id, await readJson(req)) });
});
