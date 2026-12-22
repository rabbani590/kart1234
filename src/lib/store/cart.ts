"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
export { DELIVERY_FEE, FREE_DELIVERY_ABOVE, HANDLING_FEE, computeTotals } from "@/lib/pricing";
export type { CartTotals } from "@/lib/pricing";
import { shopOfItems } from "@/lib/shops";

type CartState = {
  items: Record<number, number>; // productId -> quantity
  open: boolean;
  // Items from another shop, waiting for a yes to "Start a new cart?" (<NewCartDialog />):
  // one order comes from one shop.
  swap: Record<number, number> | null;
  confirmSwap: () => void;
  cancelSwap: () => void;
  add: (id: number) => void;
  addMany: (items: Record<number, number>) => void; // adds on top of what is already in the cart
  remove: (id: number) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
};

/** Puts items on top of the cart, or keeps them aside when they are from another shop. */
function withMore(s: CartState, more: Record<number, number>): Partial<CartState> {
  const wanted = Object.entries(more).filter(([, q]) => q > 0);
  if (!wanted.length) return {};
  const inCart = Object.keys(s.items).map(Number);
  const shop = shopOfItems(wanted.map(([id]) => Number(id)));
  const fits = !inCart.length || shopOfItems(inCart) === shop;
  // Asked twice for the same shop (a whole list being added): one question for all of it.
  const waiting = s.swap && shopOfItems(Object.keys(s.swap).map(Number)) === shop ? s.swap : {};
  const items = { ...(fits ? s.items : waiting) };
  for (const [id, q] of wanted) items[Number(id)] = (items[Number(id)] ?? 0) + q;
  return fits ? { items } : { swap: items };
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: {},
      open: false,
      swap: null,
      confirmSwap: () => set((s) => (s.swap ? { items: s.swap, swap: null } : {})),
      cancelSwap: () => set({ swap: null }),
      add: (id) => set((s) => withMore(s, { [id]: 1 })),
      addMany: (more) => set((s) => withMore(s, more)),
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
