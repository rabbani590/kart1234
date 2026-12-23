// Food needs and family plates. Someone's food needs can say something about their health, so they
// stay on this phone: never sent to the server. Logging out and deleting the account erase them.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { appStorage } from "./storage";
import { MAX_DISHES, MAX_PLATES, newPlate, type Need, type Plate, type PlateKind } from "./website";

type Diet = {
  needs: Need[];
  plates: Plate[];
  toggleNeed: (n: Need) => void;
  addPlate: (kind: PlateKind) => void;
  editPlate: (id: string, change: Partial<Omit<Plate, "id">>) => void;
  removePlate: (id: string) => void;
  clear: () => void;
};

export const toggled = <T,>(list: readonly T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

export const useDiet = create<Diet>()(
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
    { name: "kart-diet", storage: appStorage },
  ),
);
