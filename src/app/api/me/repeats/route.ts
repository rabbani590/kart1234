import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { addRepeat, listRepeats } from "@/server/repeats";

// GET /api/me/repeats - your daily deliveries and tiffins, each with its coming and past days
export const GET = route(async (req: Request) => ok({ repeats: await listRepeats(await requireUser(req)) }));

// POST /api/me/repeats  { items, window, weekdays?, from?, until?, addressId | address, areaId?, note?, expectedTotal? }
export const POST = route(async (req: Request) => {
  const u = await requireUser(req);
  return ok({ repeat: await addRepeat(u, await readJson(req)) }, { status: 201 });
});
