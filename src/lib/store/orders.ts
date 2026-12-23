"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { productById } from "@/lib/api";
import { computeTotals, type CartTotals } from "@/lib/store/cart";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { refreshMoney } from "@/lib/account-sync";
import { apiFetch } from "@/lib/backend";
import { pushPacking, pushStatus, pushStoreCancel, stampedStatuses } from "@/lib/store-sync";
import { canCancel, isSampleOrder, NO_RIDER, orderProgress, paidOnline, paysLater, seedOrders, type Fee, type Fulfilment, type Order, type OrderLine, type PackLine } from "@/lib/orders";

export type PlaceOrderInput = {
  id?: string; // order number from the server, when it was placed through the API
  waitForStore?: boolean; // the store sets its status (orders placed through the server)
  items: Record<number, number>; // productId -> quantity (the cart's shape)
  address?: string;
  payment?: string;
  totals?: CartTotals;
  areaId?: string;
  tip?: number;
  coupon?: string;
  discount?: number;
  orderedBy?: { id: string; name: string };
  forOther?: Order["forOther"];
  slot?: Order["slot"];
  note?: string;
  pickup?: Order["pickup"];
  together?: Order["together"]; // ordered with neighbours, as the server saved it
  shop?: Order["shop"]; // the local shop it is from, as the server saved it
};

type OrdersState = {
  orders: Order[]; // newest first
  placeOrder: (input: PlaceOrderInput) => Order;
  // Orders from the server (another device, or placed before this browser had them).
  mergeServerOrders: (orders: Order[]) => void;
  // Customers can cancel until packing starts; the store can cancel any open order.
  // The server sends the money back the way it was paid.
  cancelOrder: (id: string, reason?: string, by?: "customer" | "store") => void;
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
  do id = "PB" + Math.floor(100000 + Math.random() * 900000);
  while (ids.has(id));
  return id;
}

// Load saved orders before any write, so a write never replaces them with the
// sample history. localStorage is synchronous, so this finishes immediately.
function ensureLoaded() {
  if (!useOrders.persist.hasHydrated()) void useOrders.persist.rehydrate();
}

// Picking details from the server and from this device: whichever has got further wins,
// and a replacement the customer answered (on either side) beats one still waiting.
function mergeLines(local: Record<number, PackLine>, server: Record<number, PackLine>) {
  const out: Record<number, PackLine> = { ...local };
  for (const [k, s] of Object.entries(server)) {
    const id = Number(k);
    const l = local[id];
    if (!l) {
      out[id] = s;
      continue;
    }
    const answered = (p?: PackLine["sub"]) => !!p && p.status !== "pending";
    const sub = !l.sub ? s.sub : !s.sub ? l.sub : answered(s.sub) && !answered(l.sub) && s.sub.productId === l.sub.productId ? s.sub : l.sub;
    out[id] = { picked: Math.max(l.picked, s.picked), ...((l.missing ?? s.missing) !== undefined ? { missing: Math.max(l.missing ?? 0, s.missing ?? 0) } : {}), ...(sub ? { sub } : {}) };
  }
  return out;
}

export const useOrders = create<OrdersState>()(
  persist(
    (set, get) => ({
      orders: seedOrders,
      placeOrder: ({ id, waitForStore, items, address, payment, totals, areaId, tip, coupon, discount, orderedBy, forOther, slot, note, shop, pickup, together }) => {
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
        const fees: Fee[] | undefined = t.fees?.length ? t.fees : undefined;
        const order: Order = {
          id: id && !get().orders.some((o) => o.id === id) ? id : newId(get().orders),
          placedAt: now,
          lines,
          subtotal: t.subtotal,
          saved: t.saved,
          delivery: t.delivery,
          handling: t.handling,
          total: t.grand,
          address: address ?? "Home · Main Road, Vuyyuru, Andhra Pradesh 521165",
          payment: payment ?? "Cash on delivery",
          rider: SAMPLE_DATA && !pickup ? RIDERS[Math.floor(Math.random() * RIDERS.length)] : NO_RIDER,
          ...(SAMPLE_DATA && !pickup ? {} : { riderAssigned: false }),
          ...(areaId ? { areaId } : {}),
          ...(tip ? { tip } : {}),
          ...(discount ? { coupon, discount } : {}),
          ...(orderedBy ? { orderedBy } : {}),
          ...(forOther ? { forOther } : {}),
          ...(slot ? { slot } : {}),
          ...(note ? { note } : {}),
          ...(shop ? { shop } : {}),
          ...(pickup ? { pickup } : {}),
          ...(together ? { together } : {}),
          ...(fees ? { fees } : {}),
          ...(waitForStore || packerOnShift() ? { fulfilment: { lines: {} } } : {}),
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },
      mergeServerOrders: (incoming) => {
        ensureLoaded();
        set((s) => {
          const byId = new Map(s.orders.map((o) => [o.id, o]));
          let changed = false;
          for (const raw of incoming) {
            // Drop the API-only fields (live status is worked out on the device).
            const o = { ...raw } as Order & Record<string, unknown>;
            for (const k of ["status", "progress", "canCancel", "storeStatus", "statusHistory", "userId", "paymentKind", "paid"]) delete o[k];
            const waits = !!(raw as { storeStatus?: string }).storeStatus; // the store sets this order's status
            const mine = byId.get(o.id);
            if (!mine) {
              byId.set(o.id, waits ? { ...o, fulfilment: { lines: {}, ...o.fulfilment } } : o);
              changed = true;
              continue;
            }
            let next = mine;
            if (o.cancelledAt && !mine.cancelledAt) next = { ...next, cancelledAt: o.cancelledAt, cancel: o.cancel };
            // The real rider once one has the order, and the code the customer reads out at the door.
            const { deliveryCode, riderAssigned, dispatch } = o as Partial<Pick<Order, "deliveryCode" | "riderAssigned" | "dispatch">>;
            if (riderAssigned !== undefined && (riderAssigned !== next.riderAssigned || o.rider.phone !== next.rider.phone || JSON.stringify(dispatch) !== JSON.stringify(next.dispatch))) {
              next = { ...next, riderAssigned, rider: o.rider, dispatch };
            }
            // The shared order closed: this home's delivery charge got lower.
            if (o.together && JSON.stringify(o.together) !== JSON.stringify(next.together)) next = { ...next, together: o.together, delivery: o.delivery, total: o.total };
            if (o.discount && !next.discount) next = { ...next, coupon: o.coupon, discount: o.discount };
            // Refund requests and the store's answers to them.
            if (o.issues && JSON.stringify(o.issues) !== JSON.stringify(next.issues)) next = { ...next, issues: o.issues };
            if (o.bankRefunds && JSON.stringify(o.bankRefunds) !== JSON.stringify(next.bankRefunds)) next = { ...next, bankRefunds: o.bankRefunds };
            if (deliveryCode && deliveryCode !== next.deliveryCode) next = { ...next, deliveryCode };
            if (waits) {
              // Take the store's progress stamps; keep this device's picking details.
              const f = o.fulfilment ?? { lines: {} };
              const local = next.fulfilment ?? { lines: {} };
              const merged = {
                ...local,
                lines: mergeLines(local.lines, f.lines ?? {}),
                ...(f.bags && !local.bags ? { bags: f.bags } : {}),
                ...(f.packer && !local.packer ? { packer: f.packer } : {}),
                ...(f.startedAt && !local.startedAt ? { startedAt: f.startedAt } : {}),
                ...(f.packedAt && !local.packedAt ? { packedAt: f.packedAt } : {}),
                ...(f.handedAt && !local.handedAt ? { handedAt: f.handedAt } : {}),
                ...(f.deliveredAt && !local.deliveredAt ? { deliveredAt: f.deliveredAt } : {}),
              };
              if (!next.fulfilment || JSON.stringify(merged) !== JSON.stringify(next.fulfilment)) next = { ...next, fulfilment: merged };
            }
            if (next !== mine) {
              byId.set(o.id, next);
              changed = true;
            }
          }
          return changed ? { orders: [...byId.values()].sort((a, b) => b.placedAt - a.placedAt) } : {};
        });
      },
      cancelOrder: (id, reason = "Other", by = "customer") => {
        ensureLoaded();
        const now = Date.now();
        const o = get().orders.find((x) => x.id === id);
        if (!o || o.cancelledAt) return;
        const p = orderProgress(o, now);
        if (by === "customer" ? !canCancel(p) : p.delivered) return;
        // Cash on delivery and khata were never paid, so there is nothing to refund.
        const paid = !paysLater(o) && !/khata/i.test(o.payment);
        const refund = paid ? o.total : 0;
        set((s) => ({
          orders: s.orders.map((x) =>
            x.id === id
              ? { ...x, cancelledAt: now, cancel: { reason, by, refund, refundTo: !paid ? "none" : paidOnline(o) ? "source" : "wallet" } }
              : x,
          ),
        }));
        // The server cancels it too and pays the refund (orders it doesn't know just get a 404).
        if (by === "customer") void apiFetch(`/api/orders/${encodeURIComponent(id)}/cancel`, { body: { reason } }).then(refreshMoney);
        else pushStoreCancel(id, reason);
      },
      updateOrder: (id, change) => {
        ensureLoaded();
        set((s) => ({ orders: s.orders.map((o) => (o.id === id ? change(o) : o)) }));
      },
      updateFulfilment: (id, change) => {
        ensureLoaded();
        const before = get().orders.find((o) => o.id === id)?.fulfilment;
        set((s) => ({
          orders: s.orders.map((o) => (o.id === id ? { ...o, fulfilment: change(o.fulfilment ?? { lines: {} }) } : o)),
        }));
        // Packer or admin moved the order on: tell the server, which the customer's phone follows.
        const after = get().orders.find((o) => o.id === id)?.fulfilment;
        if (!after) return;
        if (JSON.stringify(before?.lines ?? {}) !== JSON.stringify(after.lines) || before?.bags !== after.bags) pushPacking(id, after);
        const pickup = get().orders.find((o) => o.id === id)?.pickup; // no "out" for an order the customer collects
        for (const st of stampedStatuses(before, after)) if (!pickup || st !== "out") pushStatus(id, st);
      },
    }),
    {
      name: "kart-orders",
      partialize: (s) => ({ orders: s.orders }),
      // Keep any order placed before saved orders finished loading.
      merge: (saved, current) => {
        const all = (saved as Partial<OrdersState> | undefined)?.orders ?? current.orders;
        // Browsers that opened the live site earlier still have the sample history saved.
        const savedOrders = SAMPLE_DATA ? all : all.filter((o) => !isSampleOrder(o));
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
