// Stands in for the website's catalogue, dictionary and recipes when its shared code is bundled
// for the app (see sync-from-website.mjs): products come from the server, texts and recipes from src/data.
import kits from "../src/data/recipes.json";
import dictionary from "../src/data/telugu.json";

type Product = { id: number; group: string; price: number; mrp: number; inStock: boolean };

export const te = dictionary as Record<string, string>;
export const KITS = kits.kits;
export const kitBySlug = (slug: string) => KITS.find((k) => k.slug === slug);

export let products: Product[] = [];
/** The products on sale now, as the app last loaded them. */
export const setProducts = (list: Product[]) => {
  products = list;
};

export const allProducts = () => products;
export const productById = (id: number) => products.find((p) => p.id === id);
/** The app has no list of items the store doesn't sell. */
export const readyList = (): (Product & { name: string })[] => [];

export const discountOf = (p: Product) => (p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0);
/** Pack sizes, cheapest first; only those in stock when there are any. */
export function variantsOf(p: Product, list: Product[] = products) {
  const all = list.filter((x) => x.group === p.group).sort((a, b) => a.price - b.price);
  const left = all.filter((x) => x.inStock);
  return left.length ? left : all;
}
export function onePerGroup(list: Product[]) {
  const seen = new Set<string>();
  return list.filter((p) => !seen.has(p.group) && seen.add(p.group));
}
export const getDeals = (minOff = 20) => onePerGroup(products.filter((p) => p.inStock && discountOf(p) >= minOff));
