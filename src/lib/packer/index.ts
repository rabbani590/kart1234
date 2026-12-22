// Packer screen helpers: where items sit in the store and how far an order is picked.
import { categories } from "@/lib/data/categories";
import { products } from "@/lib/data/products";
import { productById } from "@/lib/api";
import type { Fulfilment, Order, OrderLine, PackLine } from "@/lib/orders";
import type { Product } from "@/lib/types";

export type Staff = { id: string; name: string; pin: string };

// Mock staff accounts until real store logins exist. Every PIN is 1234.
export const STAFF: Staff[] = [
  { id: "PK01", name: "Lakshmi", pin: "1234" },
  { id: "PK02", name: "Imran", pin: "1234" },
  { id: "PK03", name: "Divya", pin: "1234" },
];

// Target time from starting a pick to a packed bag.
export const PACK_TARGET_SECONDS = 120;

export type Location = { aisle: number; shelf: string; bin: number; label: string };

// Sample layout: one aisle per category, one shelf per sub-category.
export function locationOf(productId: number): Location {
  const p = productById(productId);
  const ci = Math.max(0, categories.findIndex((c) => c.slug === p?.category));
  const si = Math.max(0, categories[ci]?.subcategories.indexOf(p?.subcategory ?? "") ?? 0);
  const aisle = ci + 1;
  const shelf = String.fromCharCode(65 + si);
  const bin = (productId % 6) + 1;
  return { aisle, shelf, bin, label: `Aisle ${aisle} · Shelf ${shelf} · Bin ${bin}` };
}

// Lines in walking order through the store.
export function pickRoute(order: Order): OrderLine[] {
  const key = (l: OrderLine) => {
    const loc = locationOf(l.productId);
    return loc.aisle * 10000 + loc.shelf.charCodeAt(0) * 10 + loc.bin;
  };
  return [...order.lines].sort((a, b) => key(a) - key(b));
}

export const lineOf = (f: Fulfilment | undefined, productId: number): PackLine =>
  f?.lines[productId] ?? { picked: 0 };

// Units of a line already dealt with (picked, missing or replaced).
export const handled = (pl: PackLine) => pl.picked + (pl.missing ?? 0) + (pl.sub?.qty ?? 0);
export const lineDone = (l: OrderLine, pl: PackLine) => handled(pl) >= l.qty;

export function pickCounts(order: Order) {
  let done = 0;
  for (const l of order.lines) if (lineDone(l, lineOf(order.fulfilment, l.productId))) done++;
  return { done, total: order.lines.length };
}

// Money to give back for items the store did not have: missing units, replacements
// the customer turned down, and the difference when a replacement costs less.
export function refundOf(order: Order) {
  const f = order.fulfilment;
  if (!f) return 0;
  return order.lines.reduce((sum, l) => sum + lineRefund(l, lineOf(f, l.productId)), 0);
}

export function lineRefund(l: OrderLine, pl: PackLine) {
  let r = (pl.missing ?? 0) * l.price;
  if (pl.sub?.status === "rejected") r += pl.sub.qty * l.price;
  else if (pl.sub && pl.sub.status !== "pending" && pl.sub.price !== undefined && pl.sub.price < l.price)
    r += pl.sub.qty * (l.price - pl.sub.price);
  return r;
}

/** Units of a line that never went into the bag (and were refunded at packing). */
export const notSent = (pl: PackLine) => (pl.missing ?? 0) + (pl.sub?.status === "rejected" ? pl.sub.qty : 0);

// How long the customer has to answer a replacement before the packer may go on without them.
export const SUB_REPLY_SECONDS = 90;

export const pendingSubs = (order: Order) =>
  order.lines.filter((l) => order.fulfilment?.lines[l.productId]?.sub?.status === "pending");

// Good replacements: other pack sizes first, then the same shelf.
export function substitutesFor(productId: number, limit = 4): Product[] {
  const p = productById(productId);
  if (!p) return [];
  const sameGroup = products.filter((x) => x.group === p.group && x.id !== p.id);
  const sameShelf = products.filter(
    (x) => x.subcategory === p.subcategory && x.group !== p.group && x.id !== p.id,
  );
  sameShelf.sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price));
  return [...sameGroup, ...sameShelf].slice(0, limit);
}

export type PackStage = "new" | "picking" | "packed" | "handed";

export function packStage(order: Order): PackStage {
  const f = order.fulfilment;
  if (f?.handedAt) return "handed";
  if (f?.packedAt) return "packed";
  if (f?.startedAt) return "picking";
  return "new";
}

/** How long an order has waited: "3:28", then "2 hr 5 min", then "4 days". */
export function waitText(totalSeconds: number) {
  if (totalSeconds < 3600) return mmss(totalSeconds);
  const min = Math.floor(totalSeconds / 60);
  if (min < 1440) return `${Math.floor(min / 60)} hr ${min % 60} min`;
  const days = Math.floor(min / 1440);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

export function mmss(totalSeconds: number) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
