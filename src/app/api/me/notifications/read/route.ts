import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { markNotificationsRead } from "@/server/notify";

// POST /api/me/notifications/read  { ids: [...] } or { all: true } -> { unread }
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok(await markNotificationsRead(u, await readJson(req)));
});
