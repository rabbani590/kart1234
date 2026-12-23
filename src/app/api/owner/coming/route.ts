import { after } from "next/server";
import { ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { runRepeatsSoon } from "@/server/repeat-run";
import { comingDays } from "@/server/repeats";

// GET /api/owner/coming - this store's daily deliveries and tiffins for the coming week
export const GET = route(async (req: Request) => {
  const o = await requireOwner(req);
  after(runRepeatsSoon);
  return ok({ days: await comingDays({ storeId: o.storeId }) });
});
