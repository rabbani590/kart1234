import { ApiError, ok, readJson, route } from "@/server/http";
import { answerApplication, approveApplication } from "@/server/partners";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/partners/:id/decision
// { action: "approve", areaIds?, checked? (stores), storeId? (riders) } or { action: "changes" | "reject", message }
export const POST = route(async (req: Request, ctx: RouteContext<"/api/admin/partners/[id]/decision">) => {
  const admin = await requireAdmin(req);
  const { id } = await ctx.params;
  const body = await readJson(req);
  if (body.action === "approve") return ok({ application: await approveApplication(id, body, admin.name) });
  if (body.action === "changes" || body.action === "reject") return ok({ application: await answerApplication(id, body.action, body.message, admin.name) });
  throw new ApiError(400, "bad_field", "action must be approve, changes or reject.");
});
