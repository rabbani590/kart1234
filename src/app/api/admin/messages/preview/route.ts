import { ok, readJson, route } from "@/server/http";
import { previewMessage } from "@/server/messages";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/messages/preview  { title, body, titleTe?, bodyTe? } -> { message, audience }  (sends nothing)
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await previewMessage(await readJson(req)));
});
