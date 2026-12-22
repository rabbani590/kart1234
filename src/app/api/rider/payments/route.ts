import { ok, route } from "@/server/http";
import { paymentsTo } from "@/server/rider-pay";
import { requireRider } from "@/server/riders";

// GET /api/rider/payments - pay received from the store, newest first
export const GET = route(async (req: Request) => ok({ payments: paymentsTo(await requireRider(req)) }));
