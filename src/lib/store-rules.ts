// Store running rules (hours, zones, extra fees) as plain functions, shared by the
// shop in the browser (src/lib/store/store-settings.ts) and the backend (src/server).
import { serviceAreas } from "@/lib/data/serviceability";
import { SUPPORT_PHONE } from "@/lib/data/help";
import type { Fee, Order } from "@/lib/orders";
import { SAMPLE_DATA } from "@/lib/sample-data";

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
  pickup: boolean; // customers may collect their order from the store
  pickupAddress: string; // of the main store; branches and local shops use their own
  whatsapp: string; // and "WhatsApp the store" opens a chat with this
};

export const DEFAULT_SETTINGS: StoreSettings = {
  openHour: 6,
  closeHour: 1,
  forceClosed: false,
  surgeOn: false,
  surgeFee: 20,
  surgeReason: "Rain",
  autoSurge: false, // Basha turned both off on 2026-12-24: only the platform fee and far villages cost extra
  lateFrom: 23,
  lateFee: 0,
  // Free in Vuyyuru mandal, long-distance fee in the other three.
  zones: Object.fromEntries(serviceAreas.filter((a) => a.city !== "Vuyyuru").map((a) => [a.id, { paused: false, fee: 15 }])),
  storePhone: SUPPORT_PHONE,
  whatsapp: SUPPORT_PHONE,
  pickup: true,
  pickupAddress: SAMPLE_DATA ? "Main Road, near Bus Stand, Vuyyuru" : "", // nobody is sent to an invented address
};

// Busy-hour rule: this many open orders in the last BUSY_WINDOW minutes adds BUSY_FEE.
export const BUSY_ORDERS = 3;
export const BUSY_WINDOW_MIN = 15;
export const BUSY_FEE = 10;

// ---- Rules ----

// Hour of day in India (decimal), whatever the device's time zone.
export function istHour(now: number) {
  const d = new Date(now + 5.5 * 3600_000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

export const withinHours = (h: number, from: number, to: number) => (from <= to ? h >= from && h < to : h >= from || h < to);

export function hourLabel(h: number) {
  const hh = ((h + 11) % 12) + 1;
  return `${hh} ${h < 12 ? "AM" : "PM"}`;
}

export type StoreState = { open: boolean; why?: "hours" | "admin"; opensAt: string; closesAt: string; late: boolean };

export function storeState(s: StoreSettings, now: number): StoreState {
  const h = istHour(now);
  const inHours = s.openHour === s.closeHour || withinHours(h, s.openHour, s.closeHour);
  return {
    open: inHours && !s.forceClosed,
    why: s.forceClosed ? "admin" : inHours ? undefined : "hours",
    opensAt: hourLabel(s.openHour),
    closesAt: hourLabel(s.closeHour),
    late: inHours && s.lateFee > 0 && withinHours(h, s.lateFrom, s.closeHour),
  };
}

type OrderTime = Pick<Order, "placedAt" | "cancelledAt">;

export function busy(orders: OrderTime[], now: number) {
  return (
    orders.filter((o) => !o.cancelledAt && now - o.placedAt >= 0 && now - o.placedAt < BUSY_WINDOW_MIN * 60_000).length >=
    BUSY_ORDERS
  );
}

/** `isBusy`: many orders in the whole store right now. Only the server knows (GET /api/store says so). */
export function feesFor(s: StoreSettings, areaId: string, now: number, isBusy: boolean): Fee[] {
  const fees: Fee[] = [];
  const zone = s.zones[areaId];
  if (zone?.fee) {
    const name = serviceAreas.find((a) => a.id === areaId)?.name ?? "your area";
    fees.push({ key: "zone", label: `Long-distance fee (${name})`, amount: zone.fee });
  }
  if (s.surgeOn && s.surgeFee > 0) fees.push({ key: "surge", label: `Surge fee (${s.surgeReason || "high demand"})`, amount: s.surgeFee });
  else if (s.autoSurge && isBusy) fees.push({ key: "busy", label: "Busy-hour fee", amount: BUSY_FEE });
  if (storeState(s, now).late) fees.push({ key: "late", label: "Late-night fee", amount: s.lateFee });
  return fees;
}
