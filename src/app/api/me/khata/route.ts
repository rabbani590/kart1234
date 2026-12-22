import { ok, readJson, route } from "@/server/http";
import { requireUser } from "@/server/auth";
import { applyKhata, getKhata } from "@/server/khata";

// GET /api/me/khata -> { khata: { status, limit, due, overdue, available, dueBy, purchases, payments, ... } }
export const GET = route(async (req: Request) => ok({ khata: await getKhata(await requireUser(req)) }));

// POST /api/me/khata  { name? }  -> ask for a khata; regulars are approved at once
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ khata: await applyKhata(u, await readJson(req)) }, { status: 201 });
});
