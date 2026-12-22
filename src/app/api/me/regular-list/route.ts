import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { getRegularList, saveRegularList } from "@/server/regular-list";

// GET /api/me/regular-list -> { list: { items: {"12": 2}, lines: [{product, qty}], total, updatedAt, lastAddedAt } }
export const GET = route(async (req: Request) => ok({ list: await getRegularList(await requireUser(req)) }));

// PUT /api/me/regular-list  { items?: {"12": 2}, addedToCart?: true }  (items replaces the whole list)
export const PUT = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ list: await saveRegularList(u, await readJson(req)) });
});
