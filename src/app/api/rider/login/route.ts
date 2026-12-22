import { ok, readJson, route } from "@/server/http";
import { riderLogin } from "@/server/riders";

// POST /api/rider/login  { riderId: "RD01", pin: "1234" } -> { token, expiresIn, rider } + kart_rider cookie
export const POST = route(async (req: Request) => {
  const b = await readJson(req);
  return ok(await riderLogin(req, b.riderId, b.pin));
});
