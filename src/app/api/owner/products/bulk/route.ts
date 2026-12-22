import type { NextRequest } from "next/server";
import { saveBulk } from "@/server/bulk";
import { ok, readJson, route } from "@/server/http";
import { requireOwner } from "@/server/owner";

// POST /api/owner/products/bulk  { file (base64 .xlsx or .csv) | text (a pasted or typed list) | items: [{ id?, name, price... }],
//                                  dryRun?, section?, veg?, rx? }
// Adds and changes many products of the owner's own store. dryRun: true only says what would happen.
export const POST = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  return ok(await saveBulk(o.storeId, await readJson(req)));
});
