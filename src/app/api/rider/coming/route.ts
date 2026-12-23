import { ok, route } from "@/server/http";
import { comingDays } from "@/server/repeats";
import { requireRider } from "@/server/riders";
import { storeIdOf } from "@/server/store/types";

// GET /api/rider/coming - how many daily deliveries and tiffins come in the next week, by time and village
export const GET = route(async (req: Request) => ok({ days: await comingDays({ fleetId: storeIdOf(await requireRider(req)) }) }));
