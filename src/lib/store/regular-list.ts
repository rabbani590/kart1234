"use client";

// "My regular list": the groceries a family buys every month, saved once and
// turned into a cart in one tap. Kept on this phone until the backend exists.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hydrationHook } from "@/lib/store/hydrate";

type RegularListState = {
  items: Record<number, number>; // productId -> quantity
  updatedAt: number;
  lastAddedAt: number; // last time the list went into the cart, for the monthly nudge
  setQty: (id: number, qty: number) => void;
  replace: (items: Record<number, number>) => void;
  merge: (items: Record<number, number>) => void;
  markAdded: () => void;
  clear: () => void;
};

const clean = (items: Record<number, number>) =>
  Object.fromEntries(Object.entries(items).filter(([, q]) => q > 0).map(([id, q]) => [Number(id), Math.min(99, q)]));

export const useRegularList = create<RegularListState>()(
  persist(
    (set) => ({
      items: {},
      updatedAt: 0,
      lastAddedAt: 0,
      setQty: (id, qty) => set((s) => ({ items: clean({ ...s.items, [id]: qty }), updatedAt: Date.now() })),
      replace: (items) => set({ items: clean(items), updatedAt: Date.now() }),
      merge: (more) =>
        set((s) => {
          const items = { ...s.items };
          for (const [id, q] of Object.entries(more)) items[Number(id)] = Math.max(items[Number(id)] ?? 0, q);
          return { items: clean(items), updatedAt: Date.now() };
        }),
      markAdded: () => set({ lastAddedAt: Date.now() }),
      clear: () => set({ items: {}, updatedAt: Date.now() }),
    }),
    { name: "kart-regular-list", skipHydration: true },
  ),
);

export const useRegularListHydrated = hydrationHook(useRegularList, "kart-regular-list");
