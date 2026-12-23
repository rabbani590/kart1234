// Catalogue on the server: the sample products (src/lib/data; none on the live site) with the store admin's
// changes on top (edited fields, added and removed products, extra categories), saved in
// the data store as the "catalog" document. Stock comes from the stock table.
import { applyOverlay, discountOf, searchIn, setCatalogOverlay, sortProducts, variantsOf } from "@/lib/api";
import { categories as baseCategories } from "@/lib/data/categories";
import { serviceAreas } from "@/lib/data/serviceability";
import type { Category, Product, SortKey } from "@/lib/types";
import { getStore } from "./db";
import { productRatings } from "./reviews";
import { MAIN_STORE } from "./store/types";

export type ProductEdit = Partial<Pick<Product, "name" | "brand" | "category" | "subcategory" | "unit" | "price" | "mrp" | "icon" | "description" | "tags" | "nutrition" | "food">>;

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

async function productsOf(doc: CatalogDoc) {
  const ratings = await productRatings();
  return applyOverlay(doc).map((p) => (ratings[p.id] ? { ...p, rating: ratings[p.id][0], ratingCount: ratings[p.id][1] } : p));
}

async function build(doc: CatalogDoc): Promise<Live> {
  const products = await productsOf(doc);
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
  return (g.__kartCatalog = await build(doc));
}

export async function saveCatalog(doc: CatalogDoc) {
  const live = await build(doc); // first, so that a catalogue the shop can't read is never saved
  await getStore().setDoc("catalog", doc);
  g.__kartCatalog = { ...live, at: Date.now() };
}

/** Changes the saved catalogue in one step, so two changes at the same time both stay. */
export async function changeCatalog(change: (doc: CatalogDoc) => CatalogDoc) {
  const doc = await getStore().updateDoc<CatalogDoc, CatalogDoc>("catalog", (now) => {
    const value = change({ ...EMPTY_CATALOG, ...(now ?? {}) });
    return { value, result: value };
  });
  g.__kartCatalog = await build(doc);
}

// ---------- Branches ----------

/** What one branch changed for its own areas: its prices, shared products it doesn't sell, its own products. */
export type BranchCatalog = { prices: Record<number, { price: number; mrp: number }>; hidden: number[]; added: Product[] };
export type BranchesDoc = { last: number; stores: Record<string, BranchCatalog> };
export const BRANCHES_KEY = "branch_catalog";
export const EMPTY_BRANCH: BranchCatalog = { prices: {}, hidden: [], added: [] };

const gb = globalThis as unknown as { __kartBranches?: { at: number; doc: BranchesDoc } };
export async function branchesDoc(): Promise<BranchesDoc> {
  const c = gb.__kartBranches;
  if (c && Date.now() - c.at < CACHE_MS) return c.doc;
  const doc = (await getStore().getDoc<BranchesDoc>(BRANCHES_KEY)) ?? { last: 0, stores: {} };
  gb.__kartBranches = { at: Date.now(), doc };
  return doc;
}
export const cacheBranches = (doc: BranchesDoc) => void (gb.__kartBranches = { at: Date.now(), doc });

/** The shared catalogue's changes with one branch's own on top. */
export function withBranch(doc: CatalogDoc, b: BranchCatalog, showHidden = false): CatalogDoc {
  const edits = { ...doc.edits };
  for (const [id, price] of Object.entries(b.prices)) edits[Number(id)] = { ...edits[Number(id)], ...price };
  return {
    ...doc,
    edits,
    added: [...doc.added.map((p) => (b.prices[p.id] ? { ...p, ...b.prices[p.id] } : p)), ...b.added],
    deleted: showHidden ? doc.deleted : [...doc.deleted, ...b.hidden],
  };
}

/** The products and prices of one Pakkinti Basket store: the main store's, or a branch's own version of them. */
export async function storeCatalog(storeId?: string, showHidden = false): Promise<Pick<Live, "doc" | "products" | "byId">> {
  const live = await catalog();
  const b = storeId && storeId !== MAIN_STORE ? (await branchesDoc()).stores[storeId] : undefined;
  if (!b) return live;
  const doc = withBranch(live.doc, b, showHidden);
  const products = await productsOf(doc);
  return { doc, products, byId: new Map(products.map((p) => [p.id, p])) };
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
  const shop = await shopFor(q.areaId);
  const { products } = await storeCatalog(shop);
  let list: Product[] = q.search ? searchIn(products, q.search) : products;
  if (q.category) list = list.filter((p) => p.category === q.category);
  if (q.subcategory) list = list.filter((p) => p.subcategory.toLowerCase() === q.subcategory!.toLowerCase());
  if (q.brand) list = list.filter((p) => p.brand.toLowerCase() === q.brand!.toLowerCase());
  if (q.tag) list = list.filter((p) => p.tags?.includes(q.tag!));
  const sort = SORTS.includes(q.sort as SortKey) ? (q.sort as SortKey) : "relevance";
  list = sortProducts(list, sort);
  const stock = await getStore().stock(undefined, shop);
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
  const shop = await shopFor(areaId);
  const { products, byId } = await storeCatalog(shop);
  const p = /^\d+$/.test(idOrSlug) ? byId.get(Number(idOrSlug)) : products.find((x) => x.slug === idOrSlug);
  if (!p) return null;
  const variants = variantsOf(p, products);
  const stock = await getStore().stock([...new Set([p.id, ...variants.map((v) => v.id)])], shop);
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
