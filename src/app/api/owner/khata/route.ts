import { ok, route } from "@/server/http";
import { listKhatas } from "@/server/khata";
import { requireOwner } from "@/server/owner";
import { mainShopOnly } from "@/server/owner-powers";

// GET /api/owner/khata -> { khatas }  (requests waiting for approval first)
export const GET = route(async (req: Request) => {
  mainShopOnly((await requireOwner(req)).storeId, "khata");
  return ok({ khatas: await listKhatas() });
});
