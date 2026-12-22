import { ok, route } from "@/server/http";
import { listKhatas } from "@/server/khata";
import { requireOwner } from "@/server/owner";

// GET /api/owner/khata -> { khatas }  (requests waiting for approval first)
export const GET = route(async (req: Request) => {
  await requireOwner(req);
  return ok({ khatas: await listKhatas() });
});
