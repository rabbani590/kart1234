import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { myTogether, startTogether } from "@/server/together";

// GET /api/together - the shared order I started that is still open, or null
export const GET = route(async (req: Request) => ok({ group: await myTogether(await requireUser(req)) }));

// POST /api/together { areaId, minutes?: 30 | 60 | 120 } - start one, to order with neighbours
export const POST = route(async (req: Request) => ok({ group: await startTogether(await requireUser(req), await readJson(req)) }, { status: 201 }));
