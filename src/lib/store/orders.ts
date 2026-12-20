"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { productById } from "@/lib/api";
import { computeTotals, type CartTotals } from "@/lib/store/cart";
import { seedOrders, type Order, type OrderLine } from "@/lib/orders";

export type PlaceOrderInput = {
  items: Record<number, number>; // productId -> quantity (the cart's shape)
  address?: string;
  payment?: string;
  totals?: CartTotals;
};

type OrdersState = {
  orders: Order[]; // newest first
  placeOrder: (input: PlaceOrderInput) => Order;
  cancelOrder: (id: string) => void;
};

const RIDERS = [
  { name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" },
  { name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" },
  { name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" },
];

const newId = () => "KRT" + Math.floor(100000 + Math.random() * 900000);

export const useOrders = create<OrdersState>()(
  persist(
    (set) => ({
      orders: seedOrders,
      placeOrder: ({ items, address, payment, totals }) => {
        const lines: OrderLine[] = [];
        for (const [id, qty] of Object.entries(items)) {
          const p = productById(Number(id));
          if (!p || qty <= 0) continue;
          lines.push({ productId: p.id, slug: p.slug, name: p.name, icon: p.icon, unit: p.unit, price: p.price, mrp: p.mrp, qty });
        }
        const t = totals ?? computeTotals(items);
        const order: Order = {
          id: newId(),
          placedAt: Date.now(),
          lines,
          subtotal: t.subtotal,
          saved: t.saved,
          delivery: t.delivery,
          handling: t.handling,
          total: t.grand,
          address: address ?? "Home · Main Road, Vuyyuru, Andhra Pradesh 521165",
          payment: payment ?? "Cash on delivery",
          rider: RIDERS[Math.floor(Math.random() * RIDERS.length)],
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },
      cancelOrder: (id) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? { ...o, cancelledAt: Date.now() } : o)) })),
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
let hydrationStarted = false;
function subscribeHydration(cb: () => void) {
  const unsub = useOrders.persist.onFinishHydration(cb);
  if (!hydrationStarted) {
    hydrationStarted = true;
    void useOrders.persist.rehydrate();
  }
  return unsub;
}
export function useOrdersHydrated() {
  return useSyncExternalStore(subscribeHydration, () => useOrders.persist.hasHydrated(), () => false);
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
