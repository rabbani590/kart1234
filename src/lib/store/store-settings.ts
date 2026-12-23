"use client";

// Store running rules set in the admin panel (/admin/store): opening hours, delivery
// zones and the extra fees quick-commerce apps charge (surge, late night, far zones).
// Saved on the server (GET /api/store, PATCH /api/admin/settings) and cached in this browser.
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Fee } from "@/lib/orders";
import type { ServiceArea } from "@/lib/types";
import { BUSY_FEE, BUSY_ORDERS, BUSY_WINDOW_MIN, DEFAULT_SETTINGS, busy, feesFor, hourLabel, istHour, storeState } from "@/lib/store-rules";
import type { StoreSettings, StoreState, ZoneRule } from "@/lib/store-rules";
export { BUSY_FEE, BUSY_ORDERS, BUSY_WINDOW_MIN, DEFAULT_SETTINGS, busy, feesFor, hourLabel, istHour, storeState };
export type { StoreSettings, StoreState, ZoneRule };
import { useNow } from "@/lib/store/orders";
import { useLocation } from "@/lib/store/location";
import { pullSettings, pushSettings } from "@/lib/store-sync";

type SettingsState = StoreSettings & {
  busyNow: boolean; // many orders in the whole store right now, as the server counts them

  update: (change: Partial<StoreSettings>) => void;
  setZone: (id: string, change: Partial<ZoneRule>) => void;
  reset: () => void;
};

export const useStoreSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      busyNow: false,
      // Admin changes are saved on the server too (every bill is worked out there).
      update: (change) => {
        set(change);
        pushSettings(change);
      },
      setZone: (id, change) => {
        set((s) => ({ zones: { ...s.zones, [id]: { ...(s.zones[id] ?? { paused: false, fee: 0 }), ...change } } }));
        pushSettings({ zones: { [id]: change } });
      },
      reset: () => {
        set(DEFAULT_SETTINGS);
        pushSettings({ ...DEFAULT_SETTINGS });
      },
    }),
    {
      name: "kart-store-settings",
      partialize: (s): StoreSettings => ({
        openHour: s.openHour,
        closeHour: s.closeHour,
        forceClosed: s.forceClosed,
        surgeOn: s.surgeOn,
        surgeFee: s.surgeFee,
        surgeReason: s.surgeReason,
        autoSurge: s.autoSurge,
        lateFrom: s.lateFrom,
        lateFee: s.lateFee,
        zones: s.zones,
        storePhone: s.storePhone,
        whatsapp: s.whatsapp,
        pickup: s.pickup,
        pickupAddress: s.pickupAddress,
      }),
      skipHydration: true,
    },
  ),
);

let started = false;
let done = false;
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!started) {
    started = true;
    window.addEventListener("storage", (e) => {
      if (e.key === "kart-store-settings") void useStoreSettings.persist.rehydrate();
    });
    Promise.resolve(useStoreSettings.persist.rehydrate())
      .catch(() => {})
      .finally(() => {
        done = true;
        listeners.forEach((l) => l());
        // Then the store's current settings from the server (and every minute after).
        void pullSettings();
        setInterval(() => void pullSettings(), 60_000);
      });
  }
  return () => listeners.delete(cb);
}
export function useSettingsHydrated() {
  return useSyncExternalStore(subscribe, () => done, () => false);
}

// Everything the shop needs to know right now for the shopper's area.
// Before settings load (and on the server) the store counts as open with no fees.
// Checkout passes the area of the chosen address, which can differ from the browsing location.
export function useStoreNow(addressArea?: ServiceArea | null) {
  const ready = useSettingsHydrated();
  const settings = useStoreSettings();
  const picked = useLocation((s) => s.area);
  const area = addressArea ?? picked;
  const now = useNow();
  if (!ready || !now) {
    return { ready: false, state: null, fees: [] as Fee[], zonePaused: false, area };
  }
  return {
    ready: true,
    state: storeState(settings, now),
    fees: feesFor(settings, area.id, now, settings.busyNow),
    zonePaused: !!settings.zones[area.id]?.paused,
    area,
  };
}
