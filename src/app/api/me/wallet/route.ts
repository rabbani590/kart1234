import { ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";

// GET /api/me/wallet -> { balance, transactions }
export const GET = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ balance: u.wallet, transactions: u.walletTxns });
});
