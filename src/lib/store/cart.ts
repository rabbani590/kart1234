"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { productById } from "@/lib/api";
import type { Fee } from "@/lib/orders";

export const DELIVERY_FEE = 25;
export const FREE_DELIVERY_ABOVE = 199;
export const HANDLING_FEE = 4;

type CartState = {
  items: Record<number, number>; // productId -> quantity
  open: boolean;
  add: (id: number) => void;
  addMany: (items: Record<number, number>) => void; // adds on top of what is already in the cart
  remove: (id: number) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: {},
      open: false,
      add: (id) => set((s) => ({ items: { ...s.items, [id]: (s.items[id] ?? 0) + 1 } })),
      addMany: (more) =>
        set((s) => {
          const items = { ...s.items };
          for (const [id, q] of Object.entries(more)) if (q > 0) items[Number(id)] = (items[Number(id)] ?? 0) + q;
          return { items };
        }),
      remove: (id) =>
        set((s) => {
          const q = (s.items[id] ?? 0) - 1;
          const items = { ...s.items };
          if (q <= 0) delete items[id];
          else items[id] = q;
          return { items };
        }),
      clear: () => set({ items: {} }),
      setOpen: (open) => set({ open }),
    }),
    {
      name: "kart-cart",
      partialize: (s) => ({ items: s.items }),
      skipHydration: true, // hydrated once on the client in <CartHydrator />
    },
  ),
);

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

export function computeTotals(items: Record<number, number>, extraFees: Fee[] = []): CartTotals {
  let count = 0;
  let subtotal = 0;
  let mrpTotal = 0;
  for (const [id, q] of Object.entries(items)) {
    const p = productById(Number(id));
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
