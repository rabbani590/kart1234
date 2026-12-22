import { ok, readJson, route } from "@/server/http";
import { saveMandiRates } from "@/server/mandi";
import { requireAdmin } from "@/server/staff";

// PATCH /api/admin/mandi  { rates: { onion: 24, potato: null } } - today's rates; null clears one
export const PATCH = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await saveMandiRates(await readJson(req)));
});
