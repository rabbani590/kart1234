import { ok, route } from "@/server/http";
import { requireOwner } from "@/server/owner";
import { ownerMoney } from "@/server/shop-money";

// GET /api/owner/money - a local shop's earnings, what is still to be paid, and payments (404 for our own stores)
export const GET = route(async (req: Request) => ok(await ownerMoney((await requireOwner(req)).storeId)));
