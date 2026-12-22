import { connection } from "next/server";
import { ok, route } from "@/server/http";
import { shopFor, storeCatalog } from "@/server/catalog";
import { getStore } from "@/server/db";

// GET /api/catalog -> the store admin's changes (edits, added, deleted, extra categories)
// and stock for every product. The web shop applies this over its built-in catalogue.
// ?areaId= gives the stock, prices and products of the store that serves that delivery area.
export const GET = route(async (req: Request) => {
  await connection();
  const areaId = new URL(req.url).searchParams.get("areaId");
  const shop = await shopFor(areaId);
  const [{ doc, products }, shelf] = await Promise.all([storeCatalog(shop), getStore().stock(undefined, shop)]);
  // Another shop lists only what it has counted; everything else is 0 there.
  const stock = shop ? Object.fromEntries(products.map((p) => [p.id, shelf[p.id] ?? 0])) : shelf;
  return ok({ catalog: doc, stock, at: Date.now() });
});
