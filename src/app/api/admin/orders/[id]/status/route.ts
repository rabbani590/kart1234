import type { NextRequest } from "next/server";
import { ok, readJson, route } from "@/server/http";
import { setOrderStatus } from "@/server/orders";
import { requireStaff } from "@/server/staff";

// POST /api/admin/orders/:id/status  { status: "accepted" | "picking" | "packed" | "out" | "delivered", code? }
// Forward only. Packers can't mark delivered, except orders the customer collects (code: what they showed). The customer's tracking follows this.
export const POST = route(async (req: NextRequest, ctx: RouteContext<"/api/admin/orders/[id]/status">) => {
  const staff = await requireStaff(req);
  const { id } = await ctx.params;
  const b = await readJson(req);
  return ok({ order: await setOrderStatus(id, b.status, { id: staff.sub, role: staff.role }, staff.storeId, b.code) });
});
