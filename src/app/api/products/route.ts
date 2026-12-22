import type { NextRequest } from "next/server";
import { int, ok, route } from "@/server/http";
import { listProducts } from "@/server/catalog";

// GET /api/products?q=milk&category=dairy-bread-eggs&subcategory=Milk&brand=Amul&tag=bestseller
//                  &sort=relevance|price-asc|price-desc|discount&inStock=1&page=1&limit=24
//                  &areaId=  (stock of the shop serving that delivery area)
export const GET = route(async (req: NextRequest) => {
  const s = req.nextUrl.searchParams;
  return ok(
    await listProducts({
      search: s.get("q"),
      category: s.get("category"),
      subcategory: s.get("subcategory"),
      brand: s.get("brand"),
      tag: s.get("tag"),
      sort: s.get("sort"),
      inStock: s.get("inStock") === "1" || s.get("inStock") === "true",
      areaId: s.get("areaId"),
      page: int(s.get("page"), "page", 1, 1000, 1),
      limit: int(s.get("limit"), "limit", 1, 100, 24),
    }),
  );
});
