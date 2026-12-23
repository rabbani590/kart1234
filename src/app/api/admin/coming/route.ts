import { after, type NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { runRepeatsSoon } from "@/server/repeat-run";
import { adminComing } from "@/server/repeats";
import { requireAdmin } from "@/server/staff";

// GET /api/admin/coming?storeId=ST03 - a store's daily deliveries and tiffins for the coming week (the main store when left out)
export const GET = route(async (req: NextRequest) => {
  await requireAdmin(req);
  after(runRepeatsSoon);
  return ok(await adminComing(req.nextUrl.searchParams.get("storeId")));
});
