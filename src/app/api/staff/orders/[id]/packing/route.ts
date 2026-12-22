import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { savePacking } from "@/server/packing";
import { requireStaff } from "@/server/staff";

// PUT /api/staff/orders/:id/packing  { lines: { [productId]: { picked, missing?, sub?: { productId, qty, status? } } }, bags? }
// A new replacement waits for the customer's answer; the packer may send status "rejected"
// for an unanswered one after 90 s. Refunds are settled when the order is marked packed.
export const PUT = route(async (req: NextRequest, ctx: RouteContext<"/api/staff/orders/[id]/packing">) => {
  const staff = await requireStaff(req);
  const { id } = await ctx.params;
  return ok({ order: await savePacking(id, await readJson(req), staff.sub, staff.storeId) });
});
