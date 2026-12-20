"use client";

// Store-side order status, shared by the admin panel (/admin) and the packer screen.
// Orders themselves stay in the customer's orders store (kart-orders); this keeps
// only what the store team changed. An order nobody has touched yet follows the
// customer app's mock timer (see orderProgress in src/lib/orders.ts).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { orderProgress, type Order } from "@/lib/orders";

export const STORE_STATUSES = ["new", "accepted", "picking", "packed", "out", "delivered", "cancelled"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];

export const STATUS_LABEL: Record<StoreStatus, string> = {
  new: "New",
  accepted: "Accepted",
  picking: "Picking",
  packed: "Packed",
  out: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

// The next step an order can move to from each status (none once finished).
export const NEXT_STATUS: Partial<Record<StoreStatus, StoreStatus>> = {
  new: "accepted",
  accepted: "picking",
  picking: "packed",
  packed: "out",
  out: "delivered",
};

export type StatusEntry = { status: StoreStatus; at: number; by?: string };

type OrderStatusState = {
  entries: Record<string, StatusEntry[]>; // orderId -> history, oldest first
  setStatus: (orderId: string, status: StoreStatus, by?: string) => void;
};

export const useOrderStatus = create<OrderStatusState>()(
  persist(
    (set) => ({
      entries: {},
      setStatus: (orderId, status, by) =>
        set((s) => ({
          entries: { ...s.entries, [orderId]: [...(s.entries[orderId] ?? []), { status, at: Date.now(), by }] },
        })),
    }),
    { name: "kart-order-status" },
  ),
);

// Untouched orders this recent wait for the store team; older ones follow the
// customer app's mock timer, so past history still reads as delivered.
export const WAITING_WINDOW_MS = 30 * 60 * 1000;

export function timerStatus(order: Order, now: number): StoreStatus {
  if (!order.cancelledAt && now - order.placedAt < WAITING_WINDOW_MS) return "new";
  const p = orderProgress(order, now);
  if (p.cancelled) return "cancelled";
  return (["new", "packed", "out", "delivered"] as const)[p.step];
}

export function storeStatusOf(order: Order, entries: Record<string, StatusEntry[]>, now: number): StoreStatus {
  if (order.cancelledAt) return "cancelled";
  const history = entries[order.id];
  return history?.length ? history[history.length - 1].status : timerStatus(order, now);
}

export const isOpenStatus = (s: StoreStatus) => s !== "delivered" && s !== "cancelled";
