import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { addProduct, adminProducts } from "@/server/admin-catalog";
import { mainShopOnly } from "@/server/owner-powers";
import { addShopItem, listShopItems, localShop } from "@/server/shop-items";
import { requireOwner } from "@/server/owner";

// GET /api/owner/products?q=&category=&lowStock=1&page=1&limit=50  (stock is the owner's own shop's)
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  const s = req.nextUrl.searchParams;
  const page = int(s.get("page"), "page", 1, 1000, 1);
  const limit = int(s.get("limit"), "limit", 1, 200, 50);
  const lowStock = s.get("lowStock") === "1" || s.get("lowStock") === "true";
  if (o.storeKind) return ok(await listShopItems(await localShop(o.storeId), { search: s.get("q"), section: s.get("section") ?? s.get("category"), lowStock, page, limit }));
  return ok(
    await adminProducts({
      search: s.get("q"),
      category: s.get("category"),
      lowStock,
      page,
      limit,
      storeId: o.storeId,
    }),
  );
});

// POST /api/owner/products  { name, brand, category, subcategory, unit, price, mrp, icon?, description?, tags?, group?, stock? }
// Main shop's owner only: products are shared by every store.
// A local shop's owner adds the shop's own items: { name, section, unit, price, mrp?, stock? or available?, icon?, description?, veg?, rx? }
export const POST = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  if (o.storeKind) return ok({ product: await addShopItem(await localShop(o.storeId), await readJson(req)) }, { status: 201 });
  mainShopOnly(o.storeId, "the product list");
  return ok({ product: await addProduct(await readJson(req)) }, { status: 201 });
});
