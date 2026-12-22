"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hydrationHook } from "@/lib/store/hydrate";

// Mandi rates the store owner typed in /admin/mandi, per day (YYYY-MM-DD, IST).
// The server keeps them (src/server/mandi.ts); this is the last copy it sent.
type MandiState = {
  days: Record<string, Record<string, number>>; // date -> product group -> ₹ per kg
  setRate: (day: string, group: string, rate: number | null) => void;
};

export const useMandi = create<MandiState>()(
  persist(
    (set) => ({
      days: {},
      setRate: (day, group, rate) =>
        set((s) => {
          const d = { ...(s.days[day] ?? {}) };
          if (rate === null || !(rate > 0)) delete d[group];
          else d[group] = Math.round(rate);
          // Keep two weeks of history.
          const days = Object.fromEntries(Object.entries({ ...s.days, [day]: d }).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 14));
          return { days };
        }),
    }),
    { name: "kart-mandi", skipHydration: true },
  ),
);

export const useMandiHydrated = hydrationHook(useMandi, "kart-mandi");
