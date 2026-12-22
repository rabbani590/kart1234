"use client";

// Products this shopper opened, newest first. Kept on this device only.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hydrationHook } from "@/lib/store/hydrate";

const KEEP = 20;
type Viewed = { ids: number[]; add: (id: number) => void; clear: () => void };

export const useRecentlyViewed = create<Viewed>()(
  persist(
    (set) => ({
      ids: [],
      add: (id) => set((s) => (s.ids[0] === id ? s : { ids: [id, ...s.ids.filter((x) => x !== id)].slice(0, KEEP) })),
      clear: () => set({ ids: [] }),
    }),
    { name: "kart-recently-viewed", skipHydration: true, partialize: (s) => ({ ids: s.ids }) },
  ),
);
export const useViewedHydrated = hydrationHook(useRecentlyViewed, "kart-recently-viewed");
