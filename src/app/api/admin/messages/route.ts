import { ok, readJson, route } from "@/server/http";
import { messagesView, sendMessage } from "@/server/messages";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/messages -> { audience: { customers, phones, push }, sent }
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await messagesView());
});

// POST /api/admin/messages  { title, body, titleTe?, bodyTe?, customers, key } - sends it to every customer.
// customers: the number shown in the preview (409 when it changed). key: made once per message, so it can't go out twice.
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await sendMessage(await readJson(req)), { status: 201 });
});
