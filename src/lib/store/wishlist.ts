"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type WishlistState = {
  ids: number[];
  toggle: (id: number) => void;
  remove: (id: number) => void;
};

export const useWishlist = create<WishlistState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids] })),
      remove: (id) => set((s) => ({ ids: s.ids.filter((x) => x !== id) })),
    }),
    { name: "kart-wishlist", skipHydration: true },
  ),
);

/** Loads saved stores after first render so server and client HTML match. */
export function useRehydrate(...stores: { persist: { rehydrate: () => unknown; hasHydrated: () => boolean } }[]) {
  useEffect(() => {
    for (const s of stores) if (!s.persist.hasHydrated()) s.persist.rehydrate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
