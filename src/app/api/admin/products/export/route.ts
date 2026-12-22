import type { NextRequest } from "next/server";
import { exportCsv } from "@/server/bulk";
import { ok, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { MAIN_STORE } from "@/server/store/types";

// GET /api/admin/products/export -> { name, csv }: the shared product list as a sheet
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  return ok({ name: "products.csv", csv: await exportCsv(MAIN_STORE) });
});
