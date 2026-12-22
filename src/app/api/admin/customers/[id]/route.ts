import type { NextRequest } from "next/server";
import { adminCustomer, editCustomer } from "@/server/admin-customers";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/customers/:id -> profile, addresses, totals, khata, note, block, ratings and last 50 orders
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/customers/[id]">) => {
  await requireAdmin(req);
  return ok(await adminCustomer((await ctx.params).id));
});

// PATCH /api/admin/customers/:id  { note?, blocked?, reason? }  (reason is needed to block) -> the same as GET
export const PATCH = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/customers/[id]">) => {
  await requireAdmin(req);
  return ok(await editCustomer((await ctx.params).id, await readJson(req)));
});
