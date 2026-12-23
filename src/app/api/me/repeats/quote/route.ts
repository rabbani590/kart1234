import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { quoteRepeat } from "@/server/repeats";

// POST /api/me/repeats/quote  (the same body as a new one) - what one day costs
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ bill: await quoteRepeat(u, await readJson(req)) });
});
