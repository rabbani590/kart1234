// Mock API layer. Every screen gets data from here, so swapping in the real
// backend later means changing only this file (see the frontend plan's API contracts).
import { categories } from "@/lib/data/categories";
import { products } from "@/lib/data/products";
import { areasForPincode, serviceAreas, SERVICE_RADIUS_KM } from "@/lib/data/serviceability";
import { SAMPLE_DATA } from "@/lib/sample-data";
import type { Category, Product, Serviceability, ServiceArea, SortKey } from "@/lib/types";
import { te } from "@/lib/i18n/te";
import { matchesLocalName } from "@/lib/search/local-names";
import { baseId, isShopItem, pickedItem, type ShopItem } from "@/lib/shops";

// --- Store admin's catalogue edits (prices, new and removed products) ---
// The admin panel keeps its changes in this browser (src/lib/store/catalog-admin.ts),
// which hands them here once loaded. Server renders never have an overlay, so they
// show the base catalogue; client code that reads from here sees the edited one.
//
// On the live site the base products are samples and are never on sale: the shop sells only
// what the store added. They stay in the code as the ready list the admin adds products from.
export const baseCatalogue: Product[] = SAMPLE_DATA ? products : [];

/** Common grocery items to copy a new product from. Their prices are samples: always ask for the real one. */
export const readyList = (): Product[] => products;

export type CatalogOverlay = { edits: Record<number, Partial<Product>>; added: Product[]; deleted: number[] };
let overlay: CatalogOverlay | null = null;
let live: Product[] | null = null;

export function setCatalogOverlay(o: CatalogOverlay | null) {
  overlay = o;
  live = null;
}

export function allProducts(): Product[] {
  if (!overlay) return baseCatalogue;
  live ??= applyOverlay(overlay);
  return live;
}

// Base catalogue with the admin's changes applied (also used by the backend).
export function applyOverlay(o: CatalogOverlay): Product[] {
  const gone = new Set(o.deleted);
  const list = [
    ...baseCatalogue.filter((p) => !gone.has(p.id)).map((p) => (o.edits[p.id] ? { ...p, ...o.edits[p.id] } : p)),
    ...o.added.filter((p) => !gone.has(p.id)),
  ];
  // Products the admin saved before the rename still carry the old house brand.
  return list.map((p) => (p.brand === "Kart Fresh" ? { ...p, brand: "Pakkinti Fresh" } : p));
}

export const discountOf = (p: Product) =>
  p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0;

export function sortProducts(list: Product[], sort: SortKey): Product[] {
  const copy = [...list];
  if (sort === "price-asc") copy.sort((a, b) => a.price - b.price);
  if (sort === "price-desc") copy.sort((a, b) => b.price - a.price);
  if (sort === "discount") copy.sort((a, b) => discountOf(b) - discountOf(a));
  return copy;
}

export async function getCategories() {
  return categories;
}

export async function getCategory(slug: string) {
  return categories.find((c) => c.slug === slug) ?? null;
}

/** A picture for a section: its first common item's, also when the store doesn't sell it yet. */
export const subcategoryIcon = (c: Category, sub: string) => products.find((p) => p.category === c.slug && p.subcategory === sub)?.icon ?? c.icon;

export async function getProducts(category?: string) {
  return category ? onePerGroup(allProducts().filter((p) => p.category === category)) : allProducts();
}

export async function getProduct(slug: string) {
  return allProducts().find((p) => p.slug === slug) ?? null;
}

export async function getBestsellers() {
  return allProducts().filter((p) => p.tags?.includes("bestseller"));
}

export async function getSimilar(p: Product, limit = 6) {
  return onePerGroup(allProducts().filter((x) => x.category === p.category && x.group !== p.group)).slice(0, limit);
}

// Sync helpers for client components (search, cart) that already hold the catalogue.
export function searchProducts(q: string): Product[] {
  return searchIn(allProducts(), q);
}

// Same search over any product list (the backend passes its own catalogue).
export function searchIn(list: Product[], q: string): Product[] {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return onePerGroup(
    list.filter((p) =>
      // Telugu names too, so "పాలు" finds milk.
      [p.name, p.brand, p.subcategory, te[p.name] ?? "", te[p.subcategory] ?? ""].some((f) => f.toLowerCase().includes(s)) ||
      // Telugu/Hindi names typed in English letters: "kandipappu", "ullipaya", "arhar".
      matchesLocalName(p, s),
    ),
  );
}

// Items of local shops the shopper opened (src/lib/store/shops.ts). They never join the product
// list above; only the cart, bills and orders look them up here.
let shopItems = new Map<number, ShopItem>();
export function setShopItems(list: ShopItem[]) {
  shopItems = new Map(list.map((p) => [p.id, p]));
}

export function productById(id: number) {
  if (isShopItem(id)) {
    const p = shopItems.get(baseId(id));
    const picked = p && pickedItem(p, id);
    // A size or add-on the shop stopped selling stays in the cart as sold out, so people see why.
    return !p || (picked && !picked.optionOff) ? picked : { ...(picked ?? p), id, stock: 0, inStock: false };
  }
  return allProducts().find((p) => p.id === id);
}

// --- Serviceability ---

export function searchServiceAreas(q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return serviceAreas;
  return serviceAreas.filter((a) =>
    [a.name, a.city, a.pincode, ...a.villages.flat()].some((f) => f.toLowerCase().includes(s)),
  );
}

export async function checkPincode(pincode: string): Promise<Serviceability> {
  const pin = pincode.trim();
  const areas = areasForPincode(pin);
  return areas.length ? { serviceable: true, area: areas[0], areas } : { serviceable: false, pincode: pin };
}

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLng = (lng2 - lng1) * r;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// Picks the nearest service area; serviceable when within that area's radius.
export async function checkCoordinates(lat: number, lng: number): Promise<Serviceability> {
  let best: ServiceArea | null = null;
  let bestKm = Infinity;
  for (const a of serviceAreas) {
    const km = distanceKm(lat, lng, a.lat, a.lng);
    if (km <= (a.radiusKm ?? SERVICE_RADIUS_KM) && km < bestKm) [best, bestKm] = [a, km];
  }
  return best
    ? { serviceable: true, area: best, areas: [best] }
    : { serviceable: false, lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
}

// Mock "notify me when you deliver here". Stored locally until the backend exists,
// so it is per-browser and not safe across tabs; the real API replaces it.
export async function requestNotify(contact: string, where: { pincode?: string; lat?: number; lng?: number }) {
  try {
    const key = "kart-notify-requests";
    let list: unknown[] = [];
    try {
      const parsed = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      // ignore malformed saved data
    }
    list.push({ contact, ...where, at: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(list));
    return { ok: true as const };
  } catch {
    return { ok: false as const };
  }
}

// Pack sizes of the same item (same group), cheapest first.
export function variantsOf(p: Product, list: Product[] = allProducts()): Product[] {
  return list.filter((x) => x.group === p.group).sort((a, b) => a.price - b.price);
}

// One card per item on listing pages: keep the first pack size of each group.
export function onePerGroup(list: Product[]): Product[] {
  const seen = new Set<string>();
  return list.filter((p) => (seen.has(p.group) ? false : (seen.add(p.group), true)));
}

export function getDeals(minOff = 20) {
  return onePerGroup(allProducts().filter((p) => discountOf(p) >= minOff));
}

export const getBrands = () => brandsIn(allProducts());

export function brandsIn(list: Product[]) {
  const map = new Map<string, { brand: string; icon: string; count: number }>();
  for (const p of list) {
    const b = map.get(p.brand) ?? { brand: p.brand, icon: p.icon, count: 0 };
    b.count++;
    map.set(p.brand, b);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export function productsByBrand(brand: string) {
  return allProducts().filter((p) => p.brand === brand);
}

export const brandSlug = (b: string) => b.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// Everyday add-ons under ₹60 that are not in the cart (by item, not pack size).
export function getMissedItems(inCart: number[], limit = 8) {
  const groups = new Set(inCart.map((id) => productById(id)?.group));
  return onePerGroup(allProducts().filter((p) => p.price < 60 && !groups.has(p.group))).slice(0, limit);
}
