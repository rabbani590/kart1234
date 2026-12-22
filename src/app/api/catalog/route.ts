import { connection } from "next/server";
import { ok, route } from "@/server/http";
import { catalog, shopFor } from "@/server/catalog";
import { getStore } from "@/server/db";

// GET /api/catalog -> the store admin's changes (edits, added, deleted, extra categories)
// and stock for every product. The web shop applies this over its built-in catalogue.
// ?areaId= gives the stock of the shop that serves that delivery area.
export const GET = route(async (req: Request) => {
  await connection();
  const areaId = new URL(req.url).searchParams.get("areaId");
  const [{ doc }, stock] = await Promise.all([catalog(), getStore().stock(undefined, await shopFor(areaId))]);
  return ok({ catalog: doc, stock, at: Date.now() });
});
