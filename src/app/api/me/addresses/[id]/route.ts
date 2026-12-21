import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { deleteAddress, updateAddress } from "@/server/users";

type Ctx = RouteContext<"/api/me/addresses/[id]">;

// PATCH /api/me/addresses/:id  (any address fields)
export const PATCH = route(async (req: NextRequest, ctx: Ctx) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  return ok({ address: await updateAddress(u, id, await readJson(req)) });
});

// DELETE /api/me/addresses/:id
export const DELETE = route(async (req: NextRequest, ctx: Ctx) => {
  const u = await requireUser(req);
  const { id } = await ctx.params;
  await deleteAddress(u, id);
  return ok({ ok: true });
});
