import type { NextRequest } from "next/server";
import { saveBulk } from "@/server/bulk";
import { ok, readJson, route } from "@/server/http";
import { requireAdmin } from "@/server/staff";
import { MAIN_STORE } from "@/server/store/types";

// POST /api/admin/products/bulk  same body as /api/owner/products/bulk, for the product list every store shares
export const POST = route(async (req: NextRequest) => {
  await requireAdmin(req);
  return ok(await saveBulk(MAIN_STORE, await readJson(req), "admin"));
});
