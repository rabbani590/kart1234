import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { customerReply, openComplaint } from "@/server/complaints";
import { ok, readJson, route } from "@/server/http";

// GET /api/me/complaints/:id -> { complaint }, and marks the answer as read
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/me/complaints/[id]">) => {
  const u = await requireUser(req);
  return ok({ complaint: await openComplaint(u, (await ctx.params).id) });
});

// POST /api/me/complaints/:id  { text, photos? } or { close: true }
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/me/complaints/[id]">) => {
  const u = await requireUser(req);
  return ok({ complaint: await customerReply(u, (await ctx.params).id, await readJson(req)) });
});
