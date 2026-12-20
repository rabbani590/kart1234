"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { serviceAreas } from "@/lib/data/serviceability";
import type { ServiceArea } from "@/lib/types";

type LocationState = {
  area: ServiceArea;
  open: boolean;
  setArea: (area: ServiceArea) => void;
  setOpen: (open: boolean) => void;
};

export const useLocation = create<LocationState>()(
  persist(
    (set) => ({
      area: serviceAreas[0],
      open: false,
      setArea: (area) => set({ area, open: false }),
      setOpen: (open) => set({ open }),
    }),
    {
      name: "kart-location",
      partialize: (s) => ({ area: s.area }),
      skipHydration: true, // hydrated on the client in <LocationPicker />
    },
  ),
);

// Keep other open tabs in sync when the location changes in one of them.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === "kart-location") useLocation.persist.rehydrate();
  });
}
