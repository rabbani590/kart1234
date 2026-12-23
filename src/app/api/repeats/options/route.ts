import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { repeatOptions } from "@/server/repeats";

// GET /api/repeats/options?areaId=vuyyuru-town - what can come every day: products, tiffins, times and the first possible day
export const GET = route(async (req: NextRequest) => ok(await repeatOptions(req.nextUrl.searchParams.get("areaId"))));
