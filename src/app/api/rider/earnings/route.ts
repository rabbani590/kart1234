import { ok, route } from "@/server/http";
import { earnings } from "@/server/rider-pay";
import { requireRider } from "@/server/riders";

// GET /api/rider/earnings -> { today, week, days, month, months, incentives, paid, due, cashInHand, rates }
export const GET = route(async (req: Request) => ok(await earnings(await requireRider(req))));
