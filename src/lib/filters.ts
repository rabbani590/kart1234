// Product filters for category, search and brand lists. Shared with the customer app
// (customer-app/scripts/sync-from-website.mjs), so both offer the same choices.
import { fitsAll, proteinPer10, type FoodItem, type Need } from "@/lib/nutrition";

export type FilterSort = "protein" | "relevance" | "price-asc" | "price-desc" | "discount";
export type Filters = {
  sort: FilterSort;
  brands: string[];
  price: string; // id of a price band, "" for any
  off: number; // at least this % off
  rating: number; // at least this many stars
  inStock: boolean;
  needs: Need[]; // only items whose packet facts fit all of these
};
export const NO_FILTERS: Filters = { sort: "relevance", brands: [], price: "", off: 0, rating: 0, inStock: false, needs: [] };

type Item = FoodItem & { id: number; brand: string; price: number; mrp: number; rating: number; ratingCount: number };

export const FILTER_SORTS: { id: FilterSort; label: string }[] = [
  { id: "relevance", label: "Relevance" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
  { id: "discount", label: "Discount" },
  { id: "protein", label: "Protein per ₹10" }, // only where some item's protein is known
];
const BANDS = [
  { id: "0-50", label: "Up to ₹50", from: 0, to: 50 },
  { id: "50-100", label: "₹51 to ₹100", from: 51, to: 100 },
  { id: "100-200", label: "₹101 to ₹200", from: 101, to: 200 },
  { id: "200-500", label: "₹201 to ₹500", from: 201, to: 500 },
  { id: "500-", label: "Above ₹500", from: 501, to: Infinity },
];
const OFFS = [10, 20, 30, 50];
const RATINGS = [4, 4.5];

const offOf = (p: Item) => (p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0);
const starsOf = (p: Item) => (p.ratingCount > 0 ? p.rating : 0);
const inBand = (p: Item, id: string) => {
  const b = BANDS.find((x) => x.id === id);
  return !b || (p.price >= b.from && p.price <= b.to);
};

/** The choices that split this list: a filter that would keep everything or nothing is left out. */
export function filterChoices(list: Item[], inStock: (id: number) => boolean) {
  const useful = (n: number) => n > 0 && n < list.length;
  const count = (keep: (p: Item) => boolean) => list.filter(keep).length;
  const brands = new Map<string, number>();
  for (const p of list) if (p.brand) brands.set(p.brand, (brands.get(p.brand) ?? 0) + 1);
  return {
    brands: brands.size > 1 ? [...brands].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)) : [],
    prices: BANDS.map((b) => ({ id: b.id, label: b.label, n: count((p) => inBand(p, b.id)) })).filter((b) => useful(b.n)),
    offs: OFFS.map((off) => ({ off, n: count((p) => offOf(p) >= off) })).filter((x) => useful(x.n)),
    ratings: RATINGS.map((stars) => ({ stars, n: count((p) => starsOf(p) >= stars) })).filter((x) => useful(x.n)),
    stock: useful(count((p) => inStock(p.id))),
    protein: list.some((p) => proteinPer10(p)),
  };
}
export type FilterChoices = ReturnType<typeof filterChoices>;

/** How many filters are on (sorting is not one). */
export const filtersOn = (f: Filters) => f.brands.length + (f.price ? 1 : 0) + (f.off ? 1 : 0) + (f.rating ? 1 : 0) + (f.inStock ? 1 : 0) + (f.needs.length ? 1 : 0);

export function applyFilters<P extends Item>(list: P[], f: Filters, inStock: (id: number) => boolean): P[] {
  const out = list.filter(
    (p) =>
      (!f.brands.length || f.brands.includes(p.brand)) &&
      (!f.price || inBand(p, f.price)) &&
      (!f.off || offOf(p) >= f.off) &&
      (!f.rating || starsOf(p) >= f.rating) &&
      (!f.inStock || inStock(p.id)) &&
      (!f.needs.length || fitsAll(f.needs, p).fit === "yes"),
  );
  if (f.sort === "price-asc") out.sort((a, b) => a.price - b.price);
  if (f.sort === "price-desc") out.sort((a, b) => b.price - a.price);
  if (f.sort === "discount") out.sort((a, b) => offOf(b) - offOf(a));
  if (f.sort === "protein") out.sort((a, b) => (proteinPer10(b) ?? -1) - (proteinPer10(a) ?? -1)); // not known goes last
  return out;
}
