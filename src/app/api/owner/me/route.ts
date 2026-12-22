import { ok, route } from "@/server/http";
import { currentOwner, ownerView } from "@/server/owner";

// GET /api/owner/me -> { owner: { name, phone }, store: { id, name }, mustChangePassword } or { owner: null }
export const GET = route(async (req: Request) => {
  const s = await currentOwner(req);
  return ok(s ? ownerView(s) : { owner: null });
});
