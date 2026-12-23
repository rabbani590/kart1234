"use client";

// Food needs and family plates. Someone's food needs can say something about their health, so
// they stay on this device: they are never sent to the server, and the store, shops and riders
// never see them. Logging out and deleting the account erase them.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_DISHES, MAX_PLATES, newPlate, type Plate, type PlateKind } from "@/lib/diet-plan";
import { isNeed, type Need } from "@/lib/nutrition";
import { hydrationHook } from "@/lib/store/hydrate";

type DietState = {
  needs: Need[];
  plates: Plate[];
  toggleNeed: (n: Need) => void;
  addPlate: (kind: PlateKind) => void;
  editPlate: (id: string, change: Partial<Omit<Plate, "id">>) => void;
  removePlate: (id: string) => void;
  clear: () => void;
};

export const toggled = <T,>(list: readonly T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export const useDiet = create<DietState>()(
  persist(
    (set) => ({
      needs: [],
      plates: [],
      toggleNeed: (n) => set((s) => ({ needs: toggled(s.needs, n) })),
      addPlate: (kind) => set((s) => (s.plates.length >= MAX_PLATES ? {} : { plates: [...s.plates, newPlate(kind, `${Date.now()}-${s.plates.length}`)] })),
      editPlate: (id, change) => set((s) => ({ plates: s.plates.map((p) => (p.id === id ? { ...p, ...change, dishes: (change.dishes ?? p.dishes).slice(0, MAX_DISHES) } : p)) })),
      removePlate: (id) => set((s) => ({ plates: s.plates.filter((p) => p.id !== id) })),
      clear: () => set({ needs: [], plates: [] }),
    }),
    {
      name: "kart-diet",
      skipHydration: true,
      partialize: ({ needs, plates }) => ({ needs, plates }),
      merge: (saved, now) => {
        const s = (saved ?? {}) as Partial<DietState>;
        return { ...now, needs: (s.needs ?? []).filter(isNeed), plates: (s.plates ?? []).map((p) => ({ ...p, needs: p.needs.filter(isNeed) })) };
      },
    },
  ),
);

export const useDietReady = hydrationHook(useDiet, "kart-diet");

const NONE: Need[] = [];
/** This shopper's food needs; none until they have loaded. */
export function useNeeds(): Need[] {
  const ready = useDietReady();
  const needs = useDiet((s) => s.needs);
  return ready ? needs : NONE;
}
