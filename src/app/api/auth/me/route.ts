import { ok, route } from "@/server/http";
import { currentUser, publicUser } from "@/server/auth";

// GET /api/auth/me -> { user } or { user: null } when logged out
export const GET = route(async (req: Request) => {
  const u = await currentUser(req);
  return ok({ user: u ? publicUser(u) : null });
});
