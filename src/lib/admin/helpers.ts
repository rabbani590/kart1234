// Helpers that save the store admin typing: auto-filled product details,
// CSV import/export of prices and stock, restock suggestions and the daily summary.
import type { Order } from "@/lib/orders";
import type { Product } from "@/lib/types";

type Stocked = Product & { stock: number };

// ---------- Fill in a new product from its name ----------

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g) ?? [];

// Finds the existing product whose name shares the most words with the new one,
// and borrows its category, sub-category, brand and picture.
export function guessFromName(name: string, products: Product[]) {
  const w = new Set(words(name).filter((x) => x.length > 2));
  if (!w.size) return null;
  let best: Product | null = null;
  let score = 0;
  for (const p of products) {
    const s = words(`${p.name} ${p.subcategory}`).filter((x) => w.has(x)).length;
    if (s > score) [best, score] = [p, s];
  }
  return best;
}

const OPENERS: Record<string, string> = {
  "fruits-vegetables": "Fresh {name}, picked and checked for quality every morning.",
  "dairy-breakfast": "{brand} {name}, kept chilled from the dairy to your door.",
  snacks: "{brand} {name}, a tasty snack for tea time, movies or the office.",
  "cold-drinks-juices": "Chilled {brand} {name}, refreshing any time of day.",
  bakery: "{brand} {name}, baked fresh and packed soft.",
  "atta-rice-dal": "{brand} {name}, cleaned and sorted for everyday home cooking.",
  "meat-fish": "Fresh {name}, cleaned, cut and packed hygienically.",
  "masala-oil": "{brand} {name}, for rich colour and taste in every dish.",
  "personal-care": "{brand} {name}, for gentle everyday care.",
  cleaning: "{brand} {name}, tough on dirt and easy on your home.",
  "baby-care": "{brand} {name}, gentle and safe for your little one.",
};

export function describeProduct(d: { name: string; brand: string; category: string; unit: string }) {
  const brand = d.brand && d.brand !== "Pakkinti Fresh" ? d.brand : "";
  const opener = (OPENERS[d.category] ?? "{brand} {name}, quality you can trust.")
    .replace("{brand}", brand)
    .replace("{name}", d.name.trim())
    .replace(/\s+/g, " ")
    .trim();
  const first = opener.charAt(0).toUpperCase() + opener.slice(1);
  return `${first}${d.unit ? ` Pack of ${d.unit}.` : ""} Delivered in minutes in Vuyyuru.`;
}

// Suggested MRP a little above the selling price, rounded to a tidy number.
export const suggestMrp = (price: number) => (price > 0 ? Math.ceil((price * 1.15) / 5) * 5 : 0);

// ---------- CSV ----------

export const CSV_HEADER = ["id", "name", "unit", "category", "price", "mrp", "stock"] as const;

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function productsToCsv(products: Stocked[]) {
  const rows = products.map((p) => [p.id, p.name, p.unit, p.category, p.price, p.mrp, p.stock].map(cell).join(","));
  return [CSV_HEADER.join(","), ...rows].join("\n");
}

function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cur);
      cur = "";
    }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur);
      if (row.some((x) => x.trim())) out.push(row);
      row = [];
      cur = "";
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}

export type CsvChange = { id: number; name: string; price?: [number, number]; mrp?: [number, number]; stock?: [number, number] };
export type CsvResult = { changes: CsvChange[]; problems: string[] };

// Reads a sheet with an id column and any of price, mrp, stock. Only changed values are returned.
export function readPriceStockCsv(text: string, products: Stocked[]): CsvResult {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  const problems: string[] = [];
  if (!rows.length) return { changes: [], problems: ["The file is empty."] };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (n: string) => head.indexOf(n);
  if (col("id") < 0) return { changes: [], problems: ['The first row needs an "id" column (download the sheet to get the right layout).'] };
  if (col("price") < 0 && col("mrp") < 0 && col("stock") < 0)
    return { changes: [], problems: ['Add at least one of the columns "price", "mrp" or "stock".'] };
  const byId = new Map(products.map((p) => [p.id, p]));
  const changes: CsvChange[] = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2;
    const id = Number(r[col("id")]);
    const p = byId.get(id);
    if (!p) return void problems.push(`Row ${line}: no product with id ${r[col("id")] || "(blank)"}.`);
    const num = (name: string) => {
      const c = col(name);
      if (c < 0 || r[c] === undefined || r[c].trim() === "") return undefined;
      const n = Number(r[c].replace(/[₹,\s]/g, ""));
      if (!Number.isFinite(n) || n < 0) {
        problems.push(`Row ${line}: ${name} "${r[c]}" is not a number.`);
        return undefined;
      }
      return Math.round(n);
    };
    const price = num("price");
    const mrp = num("mrp");
    const stock = num("stock");
    const newPrice = price ?? p.price;
    const newMrp = mrp ?? p.mrp;
    if (newPrice < 1) return void problems.push(`Row ${line}: price must be at least ₹1.`);
    if (newMrp < newPrice) return void problems.push(`Row ${line} (${p.name}): price ₹${newPrice} is above MRP ₹${newMrp}.`);
    const c: CsvChange = { id, name: p.name };
    if (price !== undefined && price !== p.price) c.price = [p.price, price];
    if (mrp !== undefined && mrp !== p.mrp) c.mrp = [p.mrp, mrp];
    if (stock !== undefined && stock !== p.stock) c.stock = [p.stock, stock];
    if (c.price || c.mrp || c.stock) changes.push(c);
  });
  return { changes, problems };
}

// ---------- Restock suggestions and daily numbers ----------

const DAY = 86400000;

export function unitsSold(orders: Order[], since: number) {
  const sold = new Map<number, number>();
  for (const o of orders) {
    if (o.cancelledAt || o.placedAt < since) continue;
    for (const l of o.lines) sold.set(l.productId, (sold.get(l.productId) ?? 0) + l.qty);
  }
  return sold;
}

export type RestockTip = { product: Stocked; perDay: number; daysLeft: number; order: number };

// Order enough for about a week of sales (at least 10), for items that will run out within 3 days.
export function restockSuggestions(products: Stocked[], orders: Order[], now: number): RestockTip[] {
  const sold = unitsSold(orders, now - 14 * DAY);
  return products
    .map((p) => {
      const perDay = (sold.get(p.id) ?? 0) / 14;
      const daysLeft = perDay ? p.stock / perDay : p.stock > 0 ? Infinity : 0;
      const target = Math.max(10, Math.ceil(perDay * 7));
      return { product: p, perDay, daysLeft, order: Math.max(0, target - p.stock) };
    })
    .filter((t) => t.order > 0 && (t.daysLeft < 3 || t.product.stock <= 5))
    .sort((a, b) => a.daysLeft - b.daysLeft || a.product.stock - b.product.stock);
}

export function topSellers(orders: Order[], since: number, limit = 5) {
  const map = new Map<number, { name: string; icon: string; qty: number; revenue: number }>();
  for (const o of orders) {
    if (o.cancelledAt || o.placedAt < since) continue;
    for (const l of o.lines) {
      const e = map.get(l.productId) ?? { name: l.name, icon: l.icon, qty: 0, revenue: 0 };
      e.qty += l.qty;
      e.revenue += l.qty * l.price;
      map.set(l.productId, e);
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, limit);
}
