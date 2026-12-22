import { ok, readJson, route } from "@/server/http";
import { sendOffer } from "@/server/notify";
import { requireAdmin } from "@/server/staff";

// POST /api/admin/notifications  { title, body, titleTe?, bodyTe? }  (store admin)
// Every customer gets it in the app's inbox; phones that agreed to offers also get a push.
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await sendOffer(await readJson(req)), { status: 201 });
});
