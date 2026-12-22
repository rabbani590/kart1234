import { connection } from "next/server";
import { ok, route } from "@/server/http";
import { catalog } from "@/server/catalog";
import { getStore } from "@/server/db";

// GET /api/catalog -> the store admin's changes (edits, added, deleted, extra categories)
// and stock for every product. The web shop applies this over its built-in catalogue.
export const GET = route(async () => {
  await connection();
  const [{ doc }, stock] = await Promise.all([catalog(), getStore().stock()]);
  return ok({ catalog: doc, stock, at: Date.now() });
});
