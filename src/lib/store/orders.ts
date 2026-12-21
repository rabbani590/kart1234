"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { productById } from "@/lib/api";
import { computeTotals, type CartTotals } from "@/lib/store/cart";
import { canCancel, orderProgress, seedOrders, type Fee, type Fulfilment, type Order, type OrderLine } from "@/lib/orders";
import { newOtp, payoutFor, toRider, tripKm } from "@/lib/rider";
import { riderOnDuty } from "@/lib/store/rider";

export type PlaceOrderInput = {
  items: Record<number, number>; // productId -> quantity (the cart's shape)
  address?: string;
  payment?: string;
  totals?: CartTotals;
  areaId?: string;
  tip?: number;
};

type OrdersState = {
  orders: Order[]; // newest first
  placeOrder: (input: PlaceOrderInput) => Order;
  cancelOrder: (id: string) => void;
  // Store side (packer screen): change how the order is being picked and packed.
  updateFulfilment: (id: string, change: (f: Fulfilment) => Fulfilment) => void;
  // Any other change to one order (rider app, refunds, issue reports).
  updateOrder: (id: string, change: (o: Order) => Order) => void;
};

// True while a packer is signed in on this device (see src/lib/store/staff.ts).
// New orders then wait for the packer instead of the timed demo timeline.
function packerOnShift() {
  try {
    return !!JSON.parse(localStorage.getItem("kart-staff") ?? "null")?.state?.staff;
  } catch {
    return false;
  }
}

const RIDERS = [
  { name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" },
  { name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" },
  { name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" },
];

function newId(taken: Order[]) {
  const ids = new Set(taken.map((o) => o.id));
  let id: string;
  do id = "KRT" + Math.floor(100000 + Math.random() * 900000);
  while (ids.has(id));
  return id;
}

// Load saved orders before any write, so a write never replaces them with the
// sample history. localStorage is synchronous, so this finishes immediately.
function ensureLoaded() {
  if (!useOrders.persist.hasHydrated()) void useOrders.persist.rehydrate();
}

export const useOrders = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: seedOrders,
      placeOrder: ({ items, address, payment, totals, areaId, tip }) => {
        ensureLoaded();
        const lines: OrderLine[] = [];
        for (const [id, qty] of Object.entries(items)) {
          const p = productById(Number(id));
          if (!p || qty <= 0) continue;
          lines.push({ productId: p.id, slug: p.slug, name: p.name, icon: p.icon, unit: p.unit, price: p.price, mrp: p.mrp, qty });
        }
        // Bill always matches the lines; caller totals are used only if they agree.
        const computed = computeTotals(items);
        const t = totals && totals.subtotal === computed.subtotal ? totals : computed;
        const now = Date.now();
        // A rider online on the rider app gets the order. With no packer on shift
        // the store packs it on the demo clock (ready a minute after placing).
        const onDuty = riderOnDuty();
        const packer = packerOnShift();
        const fulfilment = packer
          ? { lines: {} }
          : onDuty
            ? { lines: {}, packer: "Kart store", startedAt: now, packedAt: now + 60_000, bags: 1 }
            : undefined;
        const km = tripKm(areaId);
        const fees: Fee[] | undefined = t.fees?.length ? t.fees : undefined;
        const order: Order = {
          id: newId(get().orders),
          placedAt: now,
          lines,
          subtotal: t.subtotal,
          saved: t.saved,
          delivery: t.delivery,
          handling: t.handling,
          total: t.grand,
          address: address ?? "Home · Main Road, Vuyyuru, Andhra Pradesh 521165",
          payment: payment ?? "Cash on delivery",
          rider: onDuty ? toRider(onDuty) : RIDERS[Math.floor(Math.random() * RIDERS.length)],
          otp: newOtp(),
          ...(areaId ? { areaId } : {}),
          ...(tip ? { tip } : {}),
          ...(fees ? { fees } : {}),
          ...(fulfilment ? { fulfilment } : {}),
          ...(onDuty ? { dispatch: { riderId: onDuty.id, assignedAt: now, distanceKm: km, payout: payoutFor(km) } } : {}),
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },
      cancelOrder: (id) => {
        ensureLoaded();
        const now = Date.now();
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === id && canCancel(orderProgress(o, now)) ? { ...o, cancelledAt: now } : o,
          ),
        }));
      },
      updateOrder: (id, change) => {
        ensureLoaded();
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? change(o) : o)) }));
      },
      updateFulfilment: (id, change) => {
        ensureLoaded();
        set((s) => ({
          orders: s.orders.map((o) => (o.id === id ? { ...o, fulfilment: change(o.fulfilment ?? { lines: {} }) } : o)),
        }));
      },
    }),
    {
      name: "kart-orders",
      partialize: (s) => ({ orders: s.orders }),
      // Keep any order placed before saved orders finished loading.
      merge: (saved, current) => {
        const savedOrders = (saved as Partial<OrdersState> | undefined)?.orders ?? current.orders;
        const known = new Set(savedOrders.map((o) => o.id));
        const fresh = current.orders.filter((o) => !known.has(o.id) && !seedOrders.includes(o));
        return { ...current, orders: [...fresh, ...savedOrders] };
      },
      skipHydration: true, // hydrated on the client by useOrdersHydrated()
    },
  ),
);

// True once saved orders are loaded from localStorage. Server render and the
// first client render both see false, so markup matches.
// Subscribing (which React does after mount) also kicks off the one-time load.
// "Done" is set even if the saved data can't be read, so screens never hang.
let hydrationStarted = false;
let hydrationDone = false;
const hydrationListeners = new Set<() => void>();
function subscribeHydration(cb: () => void) {
  hydrationListeners.add(cb);
  if (!hydrationStarted) {
    hydrationStarted = true;
    // Another tab (say the packer screen) changed orders: show it here too.
    window.addEventListener("storage", (e) => {
      if (e.key === "kart-orders") void useOrders.persist.rehydrate();
    });
    Promise.resolve(useOrders.persist.rehydrate())
      .catch(() => {})
      .finally(() => {
        hydrationDone = true;
        hydrationListeners.forEach((l) => l());
      });
  }
  return () => hydrationListeners.delete(cb);
}
export function useOrdersHydrated() {
  return useSyncExternalStore(subscribeHydration, () => hydrationDone, () => false);
}

// A shared ticking clock (ms). Returns 0 on the server and first paint.
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribeClock(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
export function useNow() {
  return useSyncExternalStore(subscribeClock, () => now, () => 0);
}

export type { Order, OrderLine };
