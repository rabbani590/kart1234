import { ok, readJson, route } from "@/server/http";
import { publicUser, requireUser } from "@/server/auth";
import { updateProfile } from "@/server/users";

// GET /api/me -> { user, addresses }
export const GET = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ user: publicUser(u), addresses: u.addresses });
});

// PATCH /api/me  { name?, email? }
export const PATCH = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ user: await updateProfile(u, await readJson(req)) });
});
