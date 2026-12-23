"use client";

// Shared helpers for the "easy shopping" features (regular list, same-as-last-time,
// picture shopping, order for parents).
import { allProducts, productById } from "@/lib/api";
import type { Order } from "@/lib/orders";
import type { Product } from "@/lib/types";

// A typical Vuyyuru family's monthly groceries, to start a regular list from.
const STARTER: [name: string, unit: string, qty: number][] = [
  ["Sona Masoori Rice", "5 kg", 2],
  ["Toor Dal", "1 kg", 2],
  ["Urad Dal", "500 g", 1],
  ["Sunflower Oil", "1 L", 3],
  ["Sugar", "1 kg", 2],
  ["Iodised Salt", "1 kg", 1],
  ["Tea Powder", "250 g", 2],
  ["Tamarind", "200 g", 1],
  ["Red Chilli Powder", "100 g", 1],
  ["Turmeric Powder", "100 g", 1],
  ["Detergent Powder", "1 kg", 1],
  ["Neem Soap", "4 x 100 g", 1],
  ["Toothpaste", "150 g", 1],
];

export function starterList(): Record<number, number> {
  const all = allProducts();
  const out: Record<number, number> = {};
  for (const [name, unit, qty] of STARTER) {
    const p = all.find((x) => x.name === name && x.unit === unit) ?? all.find((x) => x.name === name);
    if (p) out[p.id] = qty;
  }
  return out;
}

/** Lines of a saved list that still exist in the shop, with today's prices. */
export function linesOf(items: Record<number, number>): { p: Product; qty: number }[] {
  return Object.entries(items).flatMap(([id, qty]) => {
    const p = productById(Number(id));
    return p && qty > 0 ? [{ p, qty }] : [];
  });
}

export const totalOf = (lines: { p: Product; qty: number }[]) => lines.reduce((s, l) => s + l.p.price * l.qty, 0);

/** The order's items as cart quantities (productId -> qty). */
export function itemsOfOrder(o: Order): Record<number, number> {
  const out: Record<number, number> = {};
  for (const l of o.lines) out[l.productId] = (out[l.productId] ?? 0) + l.qty;
  return out;
}

/** Most recent order that wasn't cancelled. */
export function lastOrder(orders: Order[]): Order | undefined {
  return orders.find((o) => !o.cancelledAt && !o.shop && !o.repeat && o.lines.length);
}
