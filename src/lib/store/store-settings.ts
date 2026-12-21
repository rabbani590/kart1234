"use client";

// Store running rules set in the admin panel (/admin/store): opening hours, delivery
// zones and the extra fees quick-commerce apps charge (surge, late night, far zones).
// Kept in this browser until the backend exists, like the rest of the admin data.
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { serviceAreas } from "@/lib/data/serviceability";
import { SUPPORT_PHONE } from "@/lib/data/help";
import type { Fee, Order } from "@/lib/orders";
import { useNow, useOrders } from "@/lib/store/orders";
import { useLocation } from "@/lib/store/location";

export type ZoneRule = { paused: boolean; fee: number };

export type StoreSettings = {
  openHour: number; // 0-23, India time
  closeHour: number; // 0-23; earlier than openHour means after midnight
  forceClosed: boolean; // admin closed the store now (stock count, power cut...)
  surgeOn: boolean;
  surgeFee: number;
  surgeReason: string; // shown to shoppers, e.g. "Rain"
  autoSurge: boolean; // busy-hour fee when many orders come in at once
  lateFrom: number; // hour the late-night fee starts
  lateFee: number;
  zones: Record<string, ZoneRule>; // by service area id
  storePhone: string; // shoppers' "Call the store" button rings this
  whatsapp: string; // and "WhatsApp the store" opens a chat with this
};

export const DEFAULT_SETTINGS: StoreSettings = {
  openHour: 6,
  closeHour: 1,
  forceClosed: false,
  surgeOn: false,
  surgeFee: 20,
  surgeReason: "Rain",
  autoSurge: true,
  lateFrom: 23,
  lateFee: 15,
  zones: { kankipadu: { paused: false, fee: 15 }, pamarru: { paused: false, fee: 15 } },
  storePhone: SUPPORT_PHONE,
  whatsapp: SUPPORT_PHONE,
};

// Busy-hour rule: this many open orders in the last BUSY_WINDOW minutes adds BUSY_FEE.
export const BUSY_ORDERS = 3;
export const BUSY_WINDOW_MIN = 15;
export const BUSY_FEE = 10;

type SettingsState = StoreSettings & {
  update: (change: Partial<StoreSettings>) => void;
  setZone: (id: string, change: Partial<ZoneRule>) => void;
  reset: () => void;
};

export const useStoreSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (change) => set(change),
      setZone: (id, change) =>
        set((s) => ({ zones: { ...s.zones, [id]: { ...(s.zones[id] ?? { paused: false, fee: 0 }), ...change } } })),
      reset: () => set(DEFAULT_SETTINGS),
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
      });
  }
  return () => listeners.delete(cb);
}
export function useSettingsHydrated() {
  return useSyncExternalStore(subscribe, () => done, () => false);
}

// ---- Rules ----

// Hour of day in India (decimal), whatever the device's time zone.
export function istHour(now: number) {
  const d = new Date(now + 5.5 * 3600_000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

const within = (h: number, from: number, to: number) => (from <= to ? h >= from && h < to : h >= from || h < to);

export function hourLabel(h: number) {
  const hh = ((h + 11) % 12) + 1;
  return `${hh} ${h < 12 ? "AM" : "PM"}`;
}

export type StoreState = { open: boolean; why?: "hours" | "admin"; opensAt: string; closesAt: string; late: boolean };

export function storeState(s: StoreSettings, now: number): StoreState {
  const h = istHour(now);
  const inHours = s.openHour === s.closeHour || within(h, s.openHour, s.closeHour);
  return {
    open: inHours && !s.forceClosed,
    why: s.forceClosed ? "admin" : inHours ? undefined : "hours",
    opensAt: hourLabel(s.openHour),
    closesAt: hourLabel(s.closeHour),
    late: inHours && s.lateFee > 0 && within(h, s.lateFrom, s.closeHour),
  };
}

export function busy(orders: Order[], now: number) {
  return (
    orders.filter((o) => !o.cancelledAt && now - o.placedAt >= 0 && now - o.placedAt < BUSY_WINDOW_MIN * 60_000).length >=
    BUSY_ORDERS
  );
}

export function feesFor(s: StoreSettings, areaId: string, now: number, orders: Order[]): Fee[] {
  const fees: Fee[] = [];
  const zone = s.zones[areaId];
  if (zone?.fee) {
    const name = serviceAreas.find((a) => a.id === areaId)?.name ?? "your area";
    fees.push({ key: "zone", label: `Long-distance fee (${name})`, amount: zone.fee });
  }
  if (s.surgeOn && s.surgeFee > 0) fees.push({ key: "surge", label: `Surge fee (${s.surgeReason || "high demand"})`, amount: s.surgeFee });
  else if (s.autoSurge && busy(orders, now)) fees.push({ key: "busy", label: "Busy-hour fee", amount: BUSY_FEE });
  if (storeState(s, now).late) fees.push({ key: "late", label: "Late-night fee", amount: s.lateFee });
  return fees;
}

// Everything the shop needs to know right now for the shopper's area.
// Before settings load (and on the server) the store counts as open with no fees.
export function useStoreNow() {
  const ready = useSettingsHydrated();
  const settings = useStoreSettings();
  const area = useLocation((s) => s.area);
  const orders = useOrders((s) => s.orders);
  const now = useNow();
  if (!ready || !now) {
    return { ready: false, state: null, fees: [] as Fee[], zonePaused: false, area };
  }
  return {
    ready: true,
    state: storeState(settings, now),
    fees: feesFor(settings, area.id, now, orders),
    zonePaused: !!settings.zones[area.id]?.paused,
    area,
  };
}
