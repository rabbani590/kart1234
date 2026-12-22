import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { topUp } from "@/server/wallet";

// POST /api/me/wallet/topup  { amount, method?: "UPI" | "Card" | "Netbanking" }  (demo: no real payment)
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok(await topUp(u, await readJson(req)));
});
