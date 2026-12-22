import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { addTown, townsView } from "@/server/towns";

// GET /api/admin/areas -> { mandals, areas }  every delivery area; added: true for the ones added here
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await townsView());
});

// POST /api/admin/areas  { name, city?, cityTe?, pincode, etaMinutes, lat, lng, radiusKm?, villages?: [[english, telugu]], villagesOnly?, fee?, paused? }
// Customers can pick it, and order there, as soon as it is saved (unless paused).
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok({ area: await addTown(await readJson(req)) }, { status: 201 });
});
