import type { NextRequest } from "next/server";
import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { editRepeat, stopRepeat } from "@/server/repeats";

type Ctx = RouteContext<"/api/me/repeats/[id]">;

// PATCH /api/me/repeats/:id  { any field of a new one } or { pause: { from?, until? } | null }
export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  const u = await requireUser(req);
  return ok({ repeat: await editRepeat(u, (await ctx.params).id, await readJson(req)) });
});

// DELETE /api/me/repeats/:id - stops it for good
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  const u = await requireUser(req);
  await stopRepeat(u, (await ctx.params).id);
  return ok({ ok: true });
});
