"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
export { DELIVERY_FEE, FREE_DELIVERY_ABOVE, HANDLING_FEE, computeTotals } from "@/lib/pricing";
export type { CartTotals } from "@/lib/pricing";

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
