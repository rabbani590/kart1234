import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { adminView, allStores, createStore, MAIN_STORE_NAME } from "@/server/stores";
import { serviceAreas } from "@/lib/data/serviceability";

// GET /api/admin/stores -> { stores, mainStore, areas }  (areas: every delivery area and the shop serving it)
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  const stores = await allStores();
  const owner = (id: string) => stores.find((s) => s.active && s.areaIds.includes(id));
  return ok({
    stores: stores.map(adminView),
    mainStore: { id: "main", name: MAIN_STORE_NAME, ownerPhone: process.env.OWNER_PHONE ? "set on the server" : null },
    areas: serviceAreas.map((a) => ({ id: a.id, name: a.name, mandal: a.city, storeId: owner(a.id)?.id ?? "main" })),
  });
});

// POST /api/admin/stores  { name, address?, phone?, areaIds?, owner: { name, phone, password? } }
// -> { store, password }  (password: the owner's first password, shown once; made up when left out)
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await createStore(await readJson(req)), { status: 201 });
});
