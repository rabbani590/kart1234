import { ok, readJson, route } from "@/server/http";
import { requireRider, saveLocation } from "@/server/riders";

// POST /api/rider/location  { lat, lng } - send every 10 to 20 seconds while carrying an order
export const POST = route(async (req: Request) => {
  const rider = await requireRider(req);
  await saveLocation(rider, await readJson(req));
  return ok({ ok: true });
});
