import { ok, readJson, route } from "@/server/http";
import { shopItems } from "@/server/shop-items";
import { shopForOwner } from "@/server/shops";
import { requireAdmin } from "@/server/staff";
import { adminView, allStores, branches, localShops, createStore, MAIN_STORE_NAME, mainEntry } from "@/server/stores";
import { serviceAreas } from "@/lib/data/serviceability";

// GET /api/admin/stores -> { stores, shops, mainStore, areas }  (areas: every delivery area and the shop serving it)
// mainStore.owner is null until the admin sets up the main store's owner login (POST /api/admin/stores/main/owner).
export const GET = route(async (req: Request) => {
  await requireAdmin(req);
  const list = await allStores();
  const stores = branches(list);
  const main = mainEntry(list);
  const owner = (id: string) => stores.find((s) => s.active && s.areaIds.includes(id));
  return ok({
    stores: stores.map(adminView),
    mainStore: main ? adminView(main) : { id: "main", name: MAIN_STORE_NAME, owner: null },
    // Local shops: `problems` lists why customers can't see one yet.
    shops: await Promise.all(localShops(list).map(async (s) => ({ ...adminView(s), ...(await shopForOwner(s)), itemCount: (await shopItems(s.id)).length }))),
    areas: serviceAreas.map((a) => ({ id: a.id, name: a.name, mandal: a.city, storeId: owner(a.id)?.id ?? "main" })),
  });
});

// POST /api/admin/stores  { name, address?, phone?, areaIds?, owner: { name, phone, password? } }
// With kind (restaurant, vegetables, medical...) it is a local shop with its own items; it also takes
// { homeAreaId, licence?, openHour?, closeHour?, prepMinutes? } and may share areas with others.
// -> { store, password }  (password: the owner's first password, shown once; made up when left out)
export const POST = route(async (req: Request) => {
  await requireAdmin(req);
  return ok(await createStore(await readJson(req)), { status: 201 });
});
