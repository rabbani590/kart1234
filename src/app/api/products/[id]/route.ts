import type { NextRequest } from "next/server";
import { ApiError, ok, route } from "@/server/http";
import { findProduct } from "@/server/catalog";

// GET /api/products/:idOrSlug?areaId= -> { product } (with stock and pack-size variants; stock of the shop serving areaId)
export const GET = route(async (req: NextRequest, ctx: RouteContext<"/api/products/[id]">) => {
  const { id } = await ctx.params;
  const product = await findProduct(id, req.nextUrl.searchParams.get("areaId"));
  if (!product) throw new ApiError(404, "not_found", "Product not found.");
  return ok({ product });
});
