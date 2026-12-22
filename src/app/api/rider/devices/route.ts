import { ok, readJson, route } from "@/server/http";
import { requireRider, saveRiderDevice } from "@/server/riders";

// POST /api/rider/devices  { token, platform: "android" | "ios" | "web", lang? } - phone for push messages
export const POST = route(async (req: Request) => {
  const rider = await requireRider(req);
  return ok({ device: await saveRiderDevice(rider, await readJson(req)) });
});
