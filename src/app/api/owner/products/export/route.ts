import type { NextRequest } from "next/server";
import { exportCsv } from "@/server/bulk";
import { ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";

// GET /api/owner/products/export -> { name, csv }: the store's list, to edit in Excel and send back to /bulk.
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  return ok({ name: "products.csv", csv: await exportCsv(o.storeId) });
});
