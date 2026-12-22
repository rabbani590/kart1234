import { ok, route } from "@/server/http";
import { currentOwner, ownerLogout } from "@/server/owner";
import { removeOwnerDevice } from "@/server/owner-alerts";

// POST /api/owner/logout  { deviceToken? } - also stops order alerts on that phone
export const POST = route(async (req: Request) => {
  const b = await req.json().catch(() => null);
  if (typeof b?.deviceToken === "string" && (await currentOwner(req))) await removeOwnerDevice(b.deviceToken);
  await ownerLogout();
  return ok({ ok: true });
});
