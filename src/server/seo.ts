// What search engines are told about products, brands, categories and shops the store adds while the site runs.
// Kept for 15 minutes, so crawlers don't load the database. Nothing invented: only what is on sale now.
import { cacheLife } from "next/cache";
import { brandSlug, brandsIn } from "@/lib/api";
import { kindInfo } from "@/lib/shops";
import type { Product } from "@/lib/types";
import { catalog } from "./catalog";
import { getStore } from "./db";
import { ratingsOf, type Rating } from "./reviews";
import { shopList } from "./shops";

/** "missing": the store doesn't have it. "unknown": the database didn't answer, so say nothing about it. */
export type Found<T> = { state: "found"; value: T } | { state: "missing" } | { state: "unknown" };

const LIFE = { stale: 300, revalidate: 900, expire: 3600 };
// The site is built without asking the database. Those answers are renewed at the first visit.
const AT_BUILD = { stale: 300, revalidate: 1, expire: 3600 };
const building = () => process.env.NEXT_PHASE === "phase-production-build";

async function safely<T>(read: () => Promise<Found<T>>): Promise<Found<T>> {
  try {
    return await read();
  } catch (e) {
    console.error("[seo] could not read the store", e);
    return { state: "unknown" };
  }
}

const found = <T,>(value: T | null | undefined): Found<T> => (value ? { state: "found", value } : { state: "missing" });

async function readProduct(slug: string): Promise<Found<{ product: Product; inStock: boolean; stars?: Rating }>> {
  "use cache";
  if (building()) {
    cacheLife(AT_BUILD);
    return { state: "unknown" };
  }
  cacheLife(LIFE);
  const product = (await catalog()).products.find((p) => p.slug === slug);
  if (!product) return { state: "missing" };
  const [stock, stars] = await Promise.all([getStore().stock([product.id]), ratingsOf("product")]);
  return found({ product, inStock: (stock[product.id] ?? 0) > 0, stars: stars(product.id) });
}
export const seoProduct = (slug: string) => safely(() => readProduct(slug));

async function readBrand(slug: string): Promise<Found<{ name: string }>> {
  "use cache";
  if (building()) {
    cacheLife(AT_BUILD);
    return { state: "unknown" };
  }
  cacheLife(LIFE);
  const b = brandsIn((await catalog()).products).find((x) => brandSlug(x.brand) === slug);
  return found(b && { name: b.brand });
}
export const seoBrand = (slug: string) => safely(() => readBrand(slug));

async function readCategory(slug: string): Promise<Found<{ name: string; subcategories: string[] }>> {
  "use cache";
  if (building()) {
    cacheLife(AT_BUILD);
    return { state: "unknown" };
  }
  cacheLife(LIFE);
  const c = (await catalog()).categories.find((x) => x.slug === slug);
  return found(c && { name: c.name, subcategories: c.subcategories });
}
export const seoCategory = (slug: string) => safely(() => readCategory(slug));

export type SeoShop = { id: string; name: string; kind: string; kindName: string; address: string; phone: string; areaName: string; photo: string; stars: Rating };

async function readShops(): Promise<Found<SeoShop[]>> {
  "use cache";
  if (building()) {
    cacheLife(AT_BUILD);
    return { state: "unknown" };
  }
  cacheLife(LIFE);
  const { shops } = await shopList({});
  return found(
    shops.map((s) => ({ id: s.id, name: s.name, kind: s.kind, kindName: kindInfo(s.kind)?.name ?? "Shops", address: s.address, phone: s.phone, areaName: s.areaName, photo: s.photo || s.logo, stars: { rating: s.rating, ratingCount: s.ratingCount } })),
  );
}
export const seoShops = () => safely(readShops);

export async function seoShop(id: string): Promise<Found<SeoShop>> {
  const r = await seoShops();
  return r.state === "found" ? found(r.value.find((s) => s.id === id.toUpperCase())) : r;
}

async function readPages(): Promise<Found<{ products: string[]; categories: string[]; brands: string[] }>> {
  "use cache";
  if (building()) {
    cacheLife(AT_BUILD);
    return { state: "unknown" };
  }
  cacheLife(LIFE);
  const { products } = await catalog();
  return found({
    products: products.map((p) => p.slug),
    categories: [...new Set(products.map((p) => p.category))],
    brands: brandsIn(products).map((b) => brandSlug(b.brand)),
  });
}
/** Addresses of everything on sale, for the sitemap. */
export const seoPages = () => safely(readPages);
