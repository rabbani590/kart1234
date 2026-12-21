import { ok, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { getStore } from "@/server/db";

// GET /api/me/wallet -> { balance, transactions }
export const GET = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok(await getStore().wallet(u.id));
});
