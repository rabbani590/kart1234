import { ok, route } from "@/server/http";
import { riderHome } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// GET /api/rider/orders -> { online, active, available } - available is empty while offline
export const GET = route(async (req: Request) => ok(await riderHome(await requireRider(req))));
