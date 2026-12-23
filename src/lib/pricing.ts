// Cart bill rules, shared by the shop (src/lib/store/cart.ts) and the backend (src/server).
import { productById } from "@/lib/api";
import type { Fee, Order } from "@/lib/orders";
import { shopIdOf } from "@/lib/shops";

export const DELIVERY_FEE = 25;
// On our own products only. Local shops' orders always pay DELIVERY_FEE, because the shop gets
// the whole item price and the delivery charge is what pays the rider (Basha, 2026-12-23).
export const FREE_DELIVERY_ABOVE = 199;

// What Pakkinti Basket earns on every order, instead of a commission from shops.
// "customer": a line on the bill. "shop": left off the bill, only noted on local shops'
// orders, to collect from the shop later.
export const PLATFORM_FEE = 4;
export const PLATFORM_FEE_PAID_BY = "customer" as "customer" | "shop";
const PLATFORM_FEE_LINE: Fee = { key: "platform", label: "Platform fee", amount: PLATFORM_FEE };

/** The platform fee to keep on a new order; the amount stays with the order if the fee changes later. */
export function platformFeeFor(localShop: boolean): Order["platformFee"] {
  if (!PLATFORM_FEE || (PLATFORM_FEE_PAID_BY === "shop" && !localShop)) return undefined;
  return { amount: PLATFORM_FEE, paidBy: PLATFORM_FEE_PAID_BY };
}

/** 0 on orders from before the fee. */
export const platformFeeOf = (o: Pick<Order, "platformFee" | "fees">) =>
  o.platformFee?.amount ?? o.fees?.find((f) => f.key === PLATFORM_FEE_LINE.key)?.amount ?? 0;

export type CartTotals = {
  count: number;
  subtotal: number;
  mrpTotal: number;
  saved: number;
  delivery: number;
  handling: number; // no longer charged; the platform fee replaced it
  grand: number;
  toFreeDelivery: number; // 0: reached, or a local shop's order, which is never free
  fees: Fee[]; // platform fee, then surge, late-night and zone charges (see src/lib/store/store-settings.ts)
};

/** The bill when the customer collects the order: no delivery, distance, busy-hour or late-night charge. */
export function pickupTotals(t: CartTotals): CartTotals {
  const fees = t.fees.filter((f) => f.key === PLATFORM_FEE_LINE.key);
  return { ...t, delivery: 0, toFreeDelivery: 0, fees, grand: t.subtotal + t.handling + fees.reduce((n, f) => n + f.amount, 0) };
}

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
  const local = Object.keys(items).some((id) => shopIdOf(Number(id))); // one order never mixes shops
  const delivery = count === 0 || (!local && subtotal >= FREE_DELIVERY_ABOVE) ? 0 : DELIVERY_FEE;
  const handling = 0;
  const fees = count ? [...(PLATFORM_FEE_PAID_BY === "customer" ? [PLATFORM_FEE_LINE] : []), ...extraFees].filter((f) => f.amount > 0) : [];
  const feeTotal = fees.reduce((n, f) => n + f.amount, 0);
  return {
    count,
    subtotal,
    mrpTotal,
    saved: mrpTotal - subtotal,
    delivery,
    handling,
    grand: subtotal + delivery + handling + feeTotal,
    toFreeDelivery: local ? 0 : Math.max(0, FREE_DELIVERY_ABOVE - subtotal),
    fees,
  };
}
