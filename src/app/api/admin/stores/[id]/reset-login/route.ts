import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { resetStoreLogin } from "@/server/stores";

// POST /api/admin/stores/:id/reset-login  { password? } -> { store, password }
// For a forgotten password: every phone is signed out, and the owner must pick a new password at next login.
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/stores/[id]/reset-login">) => {
  await requireAdmin(req);
  const b = await req.json().catch(() => ({}));
  return ok(await resetStoreLogin((await ctx.params).id, b && typeof b === "object" ? b : {}));
});
