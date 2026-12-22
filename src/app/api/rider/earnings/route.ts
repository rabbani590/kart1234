import { ok, route } from "@/server/http";
import { earnings } from "@/server/rider-orders";
import { requireRider } from "@/server/riders";

// GET /api/rider/earnings -> { today, week, days, cashInHand, rates }
export const GET = route(async (req: Request) => ok(await earnings(await requireRider(req))));
