// Cart bill rules, shared by the shop (src/lib/store/cart.ts) and the backend (src/server).
import { productById } from "@/lib/api";
import type { Fee } from "@/lib/orders";

export const DELIVERY_FEE = 25;
export const FREE_DELIVERY_ABOVE = 199;
export const HANDLING_FEE = 4;

export type CartTotals = {
  count: number;
  subtotal: number;
  mrpTotal: number;
  saved: number;
  delivery: number;
  handling: number;
  grand: number;
  toFreeDelivery: number;
  fees: Fee[]; // surge, late-night and zone charges (see src/lib/store/store-settings.ts)
};

export function computeTotals(
  items: Record<number, number>,
  extraFees: Fee[] = [],
  lookup: (id: number) => { price: number; mrp: number } | undefined = productById,
): CartTotals {
  let count = 0;
  let subtotal = 0;
  let mrpTotal = 0;
  for (const [id, q] of Object.entries(items)) {
    const p = lookup(Number(id));
    if (!p) continue;
    count += q;
    subtotal += p.price * q;
    mrpTotal += p.mrp * q;
  }
  const delivery = count === 0 || subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  const handling = count ? HANDLING_FEE : 0;
  const fees = count ? extraFees.filter((f) => f.amount > 0) : [];
  const feeTotal = fees.reduce((n, f) => n + f.amount, 0);
  return {
    count,
    subtotal,
    mrpTotal,
    saved: mrpTotal - subtotal,
    delivery,
    handling,
    grand: subtotal + delivery + handling + feeTotal,
    toFreeDelivery: Math.max(0, FREE_DELIVERY_ABOVE - subtotal),
    fees,
  };
}
