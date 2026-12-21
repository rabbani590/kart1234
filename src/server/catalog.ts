// Catalogue reads: products, categories, delivery areas. Product data comes from the
// sample catalogue in src/lib/data; stock comes from the data store.
import { allProducts, discountOf, productById, searchProducts, sortProducts, variantsOf } from "@/lib/api";
import { categories } from "@/lib/data/categories";
import { serviceAreas } from "@/lib/data/serviceability";
import type { Product, SortKey } from "@/lib/types";
import { getStore } from "./db";

export type ApiProduct = Product & { stock: number; inStock: boolean; discount: number };

export function withStock(p: Product, stock: Record<number, number>): ApiProduct {
  const n = stock[p.id] ?? 0;
  return { ...p, stock: n, inStock: n > 0, discount: discountOf(p) };
}

const SORTS: SortKey[] = ["relevance", "price-asc", "price-desc", "discount"];

export async function listProducts(q: {
  category?: string | null;
  subcategory?: string | null;
  search?: string | null;
  brand?: string | null;
  tag?: string | null;
  sort?: string | null;
  inStock?: boolean;
  page: number;
  limit: number;
}) {
  let list: Product[] = q.search ? searchProducts(q.search) : allProducts();
  if (q.category) list = list.filter((p) => p.category === q.category);
  if (q.subcategory) list = list.filter((p) => p.subcategory.toLowerCase() === q.subcategory!.toLowerCase());
  if (q.brand) list = list.filter((p) => p.brand.toLowerCase() === q.brand!.toLowerCase());
  if (q.tag) list = list.filter((p) => p.tags?.includes(q.tag!));
  const sort = SORTS.includes(q.sort as SortKey) ? (q.sort as SortKey) : "relevance";
  list = sortProducts(list, sort);
  const stock = await getStore().stock();
  let items = list.map((p) => withStock(p, stock));
  if (q.inStock) items = items.filter((p) => p.inStock);
  const start = (q.page - 1) * q.limit;
  return { items: items.slice(start, start + q.limit), total: items.length, page: q.page, limit: q.limit };
}

/** By numeric id or by slug. */
export async function findProduct(idOrSlug: string) {
  const p = /^\d+$/.test(idOrSlug) ? productById(Number(idOrSlug)) : allProducts().find((x) => x.slug === idOrSlug);
  if (!p) return null;
  const variants = variantsOf(p);
  const stock = await getStore().stock([...new Set([p.id, ...variants.map((v) => v.id)])]);
  return { ...withStock(p, stock), variants: variants.map((v) => withStock(v, stock)) };
}

export function listCategories() {
  const counts = new Map<string, number>();
  for (const p of allProducts()) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return categories.map((c) => ({ ...c, productCount: counts.get(c.slug) ?? 0 }));
}

export const areaById = (id: string) => serviceAreas.find((a) => a.id === id) ?? null;
export const areasForPincode = (pin: string) => serviceAreas.filter((a) => a.pincode === pin);
