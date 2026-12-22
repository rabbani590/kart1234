import { ok, readJson, route } from "@/server/http";
import { recordPayment } from "@/server/rider-pay";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/riders/:id/payments  { amount, method: cash|upi|bank, note? } - a record only; no money moves
export const POST = route(async (req: Request, ctx: RouteContext<"/api/admin/riders/[id]/payments">) => {
  const staff = await requireAdmin(req);
  return ok(await recordPayment((await ctx.params).id.toUpperCase(), await readJson(req), staff.sub), { status: 201 });
});
