import { requireUser } from "@/server/auth";
import { joinGym, leaveGym, myGym } from "@/server/gyms";
import { ok, readJson, route } from "@/server/http";

// GET /api/me/gym -> { on, gym: { name, active } or null, price: the group price as a coupon, or null }
export const GET = route(async (req: Request) => ok(await myGym(await requireUser(req))));

// POST /api/me/gym  { code }  -> the same
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok(await joinGym(req, u, await readJson(req)), { status: 201 });
});

// DELETE /api/me/gym  leaves the gym -> the same
export const DELETE = route(async (req: Request) => {
  const u = await requireUser(req);
  await leaveGym(u.id);
  return ok(await myGym(u));
});
