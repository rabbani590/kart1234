"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hydrationHook } from "@/lib/store/hydrate";
import type { RationWish } from "@/lib/ration";

type Wish = Required<RationWish>;
type RationState = Wish & {
  setPeople: (n: number) => void;
  setBudget: (n: number | null) => void;
  change: (f: (w: Wish) => Partial<Wish>) => void;
  reset: () => void;
};

const NONE = { must: [], choose: {}, qty: {} };

// What this family wants in its monthly ration. Kept on the phone, so next month starts from the same choices.
export const useRation = create<RationState>()(
  persist(
    (set) => ({
      people: 4,
      budget: null,
      home: [],
      ...NONE,
      setPeople: (n) => set({ people: Math.min(15, Math.max(1, n)), ...NONE }), // packs typed for 2 people are wrong for 6
      setBudget: (budget) => set({ budget, ...NONE }),
      change: (f) => set((s) => f(s)),
      reset: () => set({ home: [], ...NONE }),
    }),
    { name: "kart-ration", skipHydration: true },
  ),
);
export const useRationHydrated = hydrationHook(useRation, "kart-ration");
