import { ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { leaveFamily } from "@/server/family";

// POST /api/family/leave  (when the owner leaves, the family account is deleted; orders stay)
export const POST = route(async (req: Request) => {
  await leaveFamily(await requireUser(req));
  return ok({ family: null });
});
