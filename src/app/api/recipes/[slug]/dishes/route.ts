import type { NextRequest } from "next/server";
import { ok, route } from "@/server/http";
import { dishesForRecipe } from "@/server/shops";

// GET /api/recipes/:slug/dishes?areaId= -> { dishes }  (the same dish ready-made, from restaurants delivering there)
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/recipes/[slug]/dishes">) => ok(await dishesForRecipe((await ctx.params).slug, req.nextUrl.searchParams.get("areaId"))));
