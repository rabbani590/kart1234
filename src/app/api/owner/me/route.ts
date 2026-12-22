import { ok, route } from "@/server/http";
import { currentOwner } from "@/server/owner";

// GET /api/owner/me -> { owner } or { owner: null }
export const GET = route(async (req: Request) => {
  const s = await currentOwner(req);
  return ok({ owner: s ? { name: s.name } : null });
});
