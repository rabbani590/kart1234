import { connection } from "next/server";
import { ok, route } from "@/server/http";
import { shopFor, storeCatalog } from "@/server/catalog";
import { getStore } from "@/server/db";
import { productRatings } from "@/server/reviews";

// GET /api/catalog -> the store admin's changes (edits, added, deleted, extra categories)
// stock for every product and customers' ratings ({ id: [average, count] }). The web shop applies this over its built-in catalogue.
// ?areaId= gives the stock, prices and products of the store that serves that delivery area.
export const GET = route(async (req: Request) => {
  await connection();
  const areaId = new URL(req.url).searchParams.get("areaId");
  const shop = await shopFor(areaId);
  const [{ doc, products }, shelf, ratings] = await Promise.all([storeCatalog(shop), getStore().stock(undefined, shop), productRatings()]);
  // Another shop lists only what it has counted; everything else is 0 there.
  const stock = shop ? Object.fromEntries(products.map((p) => [p.id, shelf[p.id] ?? 0])) : shelf;
  return ok({ catalog: doc, stock, ratings, at: Date.now() });
});
