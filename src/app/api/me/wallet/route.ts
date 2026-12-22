import { ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { walletView } from "@/server/wallet";

// GET /api/me/wallet -> { balance, transactions, shared }  (shared = the family whose wallet this is, or null)
export const GET = route(async (req: Request) => ok(await walletView(await requireUser(req))));
