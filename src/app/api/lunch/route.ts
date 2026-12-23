import { requireUser } from "@/server/auth";
import { ok, readJson, route } from "@/server/http";
import { myLunches, startLunch } from "@/server/lunch";

// GET /api/lunch - group lunches I started or picked a dish in, newest first
export const GET = route(async (req: Request) => ok({ lunches: await myLunches(await requireUser(req)) }));

// POST /api/lunch { shopId, areaId, minutes?: 15 | 30 | 60 | 120 } - start one at a restaurant
export const POST = route(async (req: Request) => ok({ lunch: await startLunch(await requireUser(req), await readJson(req)) }, { status: 201 }));
