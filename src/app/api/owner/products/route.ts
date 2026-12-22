import type { NextRequest } from "next/server";
import { int, ok, readJson, route } from "@/server/http";
import { addProduct, adminProducts } from "@/server/admin-catalog";
import { addBranchProduct, branchProducts } from "@/server/branch-catalog";
import { isMainShop } from "@/server/owner-powers";
import { addShopItem, listShopItems, localShop } from "@/server/shop-items";
import { requireOwner } from "@/server/owner";

// GET /api/owner/products?q=&category=&lowStock=1&page=1&limit=50  (prices and stock are the owner's own store's)
// A branch can also ask for category=own (only sold there) and category=hidden (shared, but not sold there).
export const GET = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  const s = req.nextUrl.searchParams;
  const page = int(s.get("page"), "page", 1, 1000, 1);
  const limit = int(s.get("limit"), "limit", 1, 200, 50);
  const lowStock = s.get("lowStock") === "1" || s.get("lowStock") === "true";
  if (o.storeKind) return ok(await listShopItems(await localShop(o.storeId), { search: s.get("q"), section: s.get("section") ?? s.get("category"), lowStock, page, limit }));
  if (!isMainShop(o.storeId)) return ok(await branchProducts(o.storeId, { search: s.get("q"), category: s.get("category"), lowStock, page, limit }));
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
// The main store's owner adds to the list every store shares, a branch's owner to their own store only.
// A local shop's owner adds the shop's own items: { name, section, unit, price, mrp?, stock? or available?, icon?, description?, veg?, rx?, sizes?, addons? }
export const POST = route(async (req: NextRequest) => {
  const o = await requireOwner(req);
  if (o.storeKind) return ok({ product: await addShopItem(await localShop(o.storeId), await readJson(req)) }, { status: 201 });
  if (!isMainShop(o.storeId)) return ok({ product: await addBranchProduct(o.storeId, await readJson(req)) }, { status: 201 });
  return ok({ product: await addProduct(await readJson(req)) }, { status: 201 });
});
