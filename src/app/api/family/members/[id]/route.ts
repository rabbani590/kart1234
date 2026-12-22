import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { removeMember, updateMember } from "@/server/family";

type Ctx = RouteContext<"/api/family/members/[id]">;

// PATCH /api/family/members/:id  { name?, phone?, relation?, limit? }  (owner only; limit null or 0 = no limit)
export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  return ok({ family: await updateMember(u, id, await readJson(req)) });
});

// DELETE /api/family/members/:id  (owner only)
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  return ok({ family: await removeMember(u, id) });
});
