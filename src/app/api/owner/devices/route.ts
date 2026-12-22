import { ok, readJson, route } from "@/server/http";
import { addOwnerDevice } from "@/server/owner-alerts";
import { requireOwner } from "@/server/owner";

// POST /api/owner/devices  { token, platform, lang? } - this phone gets new-order alerts
export const POST = route(async (req: Request) => {
  const o = await requireOwner(req);
  return ok({ device: await addOwnerDevice(await readJson(req), o) }, { status: 201 });
});
