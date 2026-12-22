import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { payKhata } from "@/server/khata";

// POST /api/me/khata/pay  { amount, method?: "UPI" }  (demo: no real payment; cash is recorded by the store)
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ khata: await payKhata(u, await readJson(req)) });
});
