import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { shopPage } from "@/server/shops";

// GET /api/shops/:id?areaId= -> { shop, delivers, sections, items }  (every item, with the shop's own prices and stock)
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/shops/[id]">) => ok(await shopPage((await ctx.params).id, req.nextUrl.searchParams.get("areaId"))));
