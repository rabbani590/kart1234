import { ok, readJson, route } from "@/server/http";
import { requireRider, riderProfile, setOnline } from "@/server/riders";

// GET /api/rider/me -> { rider } with the store cash still in hand
export const GET = route(async (req: Request) => ok({ rider: await riderProfile(await requireRider(req)) }));

// PATCH /api/rider/me  { online: true } - start or stop getting new orders
export const PATCH = route(async (req: Request) => {
  const rider = await requireRider(req);
  return ok({ rider: await setOnline(rider, (await readJson(req)).online) });
});
