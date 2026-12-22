// Catalogue on the server: the sample products (src/lib/data; none on the live site) with the store admin's
// changes on top (edited fields, added and removed products, extra categories), saved in
// the data store as the "catalog" document. Stock comes from the stock table.
import { applyOverlay, discountOf, searchIn, setCatalogOverlay, sortProducts, variantsOf } from "@/lib/api";
import { categories as baseCategories } from "@/lib/data/categories";
import { serviceAreas } from "@/lib/data/serviceability";
import type { Category, Product, SortKey } from "@/lib/types";
import { getStore } from "./db";
import { MAIN_STORE } from "./store/types";

export type ProductEdit = Partial<Pick<Product, "name" | "brand" | "category" | "subcategory" | "unit" | "price" | "mrp" | "icon" | "description" | "tags">>;

export type CatalogDoc = {
  edits: Record<number, ProductEdit>;
  added: Product[];
  deleted: number[];
  extraCategories: Category[];
  extraSubcategories: Record<string, string[]>;
};

export const EMPTY_CATALOG: CatalogDoc = { edits: {}, added: [], deleted: [], extraCategories: [], extraSubcategories: {} };

type Live = { at: number; doc: CatalogDoc; products: Product[]; byId: Map<number, Product>; categories: Category[] };
const g = globalThis as unknown as { __kartCatalog?: Live };
const CACHE_MS = 5000; // other server copies pick up admin changes within 5 s

function build(doc: CatalogDoc): Live {
  const products = applyOverlay(doc);
  setCatalogOverlay(doc); // the list reader (WhatsApp) looks products up there
  return {
    at: Date.now(),
    doc,
    products,
    byId: new Map(products.map((p) => [p.id, p])),
    categories: [...baseCategories, ...doc.extraCategories].map((c) => ({
      ...c,
      subcategories: [...c.subcategories, ...(doc.extraSubcategories[c.slug] ?? [])],
    })),
  };
}

export async function catalog(): Promise<Live> {
  const c = g.__kartCatalog;
  if (c && Date.now() - c.at < CACHE_MS) return c;
  const doc = { ...EMPTY_CATALOG, ...((await getStore().getDoc<CatalogDoc>("catalog")) ?? {}) };
  g.__kartCatalog = build(doc);
  return g.__kartCatalog;
}

export async function saveCatalog(doc: CatalogDoc) {
  await getStore().setDoc("catalog", doc);
  g.__kartCatalog = build(doc);
}

/** Changes the saved catalogue in one step, so two changes at the same time both stay. */
export async function changeCatalog(change: (doc: CatalogDoc) => CatalogDoc) {
  const doc = await getStore().updateDoc<CatalogDoc, CatalogDoc>("catalog", (now) => {
    const value = change({ ...EMPTY_CATALOG, ...(now ?? {}) });
    return { value, result: value };
  });
  g.__kartCatalog = build(doc);
}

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
  areaId?: string | null; // stock of the shop serving this area
  page: number;
  limit: number;
}) {
  const { products } = await catalog();
  let list: Product[] = q.search ? searchIn(products, q.search) : products;
  if (q.category) list = list.filter((p) => p.category === q.category);
  if (q.subcategory) list = list.filter((p) => p.subcategory.toLowerCase() === q.subcategory!.toLowerCase());
  if (q.brand) list = list.filter((p) => p.brand.toLowerCase() === q.brand!.toLowerCase());
  if (q.tag) list = list.filter((p) => p.tags?.includes(q.tag!));
  const sort = SORTS.includes(q.sort as SortKey) ? (q.sort as SortKey) : "relevance";
  list = sortProducts(list, sort);
  const stock = await getStore().stock(undefined, await shopFor(q.areaId));
  let items = list.map((p) => withStock(p, stock));
  if (q.inStock) items = items.filter((p) => p.inStock);
  const start = (q.page - 1) * q.limit;
  return { items: items.slice(start, start + q.limit), total: items.length, page: q.page, limit: q.limit };
}

/** By numeric id or by slug. */
/** The shop serving an area (the main shop when no area is given). */
export async function shopFor(areaId?: string | null) {
  if (!areaId || !areaById(areaId)) return undefined;
  const { storeForArea } = await import("./stores");
  const { id } = await storeForArea(areaId);
  return id === MAIN_STORE ? undefined : id;
}

export async function findProduct(idOrSlug: string, areaId?: string | null) {
  const { products, byId } = await catalog();
  const p = /^\d+$/.test(idOrSlug) ? byId.get(Number(idOrSlug)) : products.find((x) => x.slug === idOrSlug);
  if (!p) return null;
  const variants = variantsOf(p, products);
  const stock = await getStore().stock([...new Set([p.id, ...variants.map((v) => v.id)])], await shopFor(areaId));
  return { ...withStock(p, stock), variants: variants.map((v) => withStock(v, stock)) };
}

export async function listCategories() {
  const { products, categories } = await catalog();
  const counts = new Map<string, number>();
  for (const p of products) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
  return categories.map((c) => ({ ...c, productCount: counts.get(c.slug) ?? 0 }));
}

export const areaById = (id: string) => serviceAreas.find((a) => a.id === id) ?? null;
export { areasForPincode } from "@/lib/data/serviceability";
