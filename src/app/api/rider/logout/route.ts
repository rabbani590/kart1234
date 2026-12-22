import { ok, route } from "@/server/http";
import { requireRider, riderLogout } from "@/server/riders";

// POST /api/rider/logout  { deviceToken? } - goes offline; deviceToken stops messages to this phone
export const POST = route(async (req: Request) => {
  const rider = await requireRider(req);
  const b = await req.json().catch(() => ({}));
  await riderLogout(rider, b?.deviceToken);
  return ok({ ok: true });
});
