"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { orderProgress, type Order } from "@/lib/orders";
import { hydrationHook } from "@/lib/store/hydrate";

// Khata (credit book): trusted regular customers buy now and settle at the end of
// the month, like at a kirana shop. Purchases are the orders paid "on khata"
// (read from the orders store, so a cancelled order drops off by itself);
// this store keeps the account and the payments made against it.

export const KHATA_PAYMENT = "Kart Khata · pay by month end";
export const KHATA_DEFAULT_LIMIT = 2000;
export const KHATA_TRUSTED_ORDERS = 3; // delivered orders that auto-approve a request

export type KhataStatus = "none" | "pending" | "approved" | "paused";
export type KhataPayment = { id: string; amount: number; at: number; method: string };

type KhataState = {
  status: KhataStatus;
  limit: number;
  name: string;
  phone: string;
  appliedAt?: number;
  approvedAt?: number;
  payments: KhataPayment[]; // newest first
  apply: (name: string, phone: string, deliveredOrders: number) => void;
  approve: (limit?: number) => void;
  setLimit: (limit: number) => void;
  pause: () => void;
  resume: () => void;
  pay: (amount: number, method: string) => void;
  close: () => void;
};

export const useKhata = create<KhataState>()(
  persist(
    (set) => ({
      status: "none",
      limit: KHATA_DEFAULT_LIMIT,
      name: "",
      phone: "",
      payments: [],
      apply: (name, phone, deliveredOrders) => {
        const now = Date.now();
        const trusted = deliveredOrders >= KHATA_TRUSTED_ORDERS;
        set({ name, phone, appliedAt: now, status: trusted ? "approved" : "pending", ...(trusted ? { approvedAt: now } : {}) });
      },
      approve: (limit) => set((s) => ({ status: "approved", approvedAt: Date.now(), limit: limit ?? s.limit })),
      setLimit: (limit) => set({ limit: Math.max(0, Math.round(limit)) }),
      pause: () => set({ status: "paused" }),
      resume: () => set({ status: "approved" }),
      pay: (amount, method) =>
        set((s) => ({ payments: [{ id: `kp${Date.now()}`, amount: Math.round(amount), at: Date.now(), method }, ...s.payments] })),
      close: () => set({ status: "none", appliedAt: undefined, approvedAt: undefined }),
    }),
    { name: "kart-khata", skipHydration: true },
  ),
);

export const useKhataHydrated = hydrationHook(useKhata, "kart-khata");

export const isKhataOrder = (o: Order) => o.payment === KHATA_PAYMENT && !o.cancelledAt;

export function khataSummary(orders: Order[], payments: KhataPayment[], limit: number, now: number) {
  const bought = orders.filter(isKhataOrder);
  const spent = bought.reduce((n, o) => n + o.total, 0);
  const paid = payments.reduce((n, p) => n + p.amount, 0);
  const due = Math.max(0, spent - paid);
  const advance = Math.max(0, paid - spent);
  // Anything bought before this month and still unpaid is overdue.
  const monthStart = startOfMonthIST(now);
  const before = bought.filter((o) => o.placedAt < monthStart).reduce((n, o) => n + o.total, 0);
  const overdue = Math.max(0, before - paid);
  return { bought, spent, paid, due, advance, overdue, available: Math.max(0, limit - due), dueBy: endOfMonthIST(now) };
}

const IST = 5.5 * 3_600_000;
function startOfMonthIST(now: number) {
  const d = new Date(now + IST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - IST;
}
function endOfMonthIST(now: number) {
  const d = new Date(now + IST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0) - IST; // last day, 00:00 IST
}

export const deliveredCount = (orders: Order[], now: number) =>
  orders.filter((o) => !o.cancelledAt && orderProgress(o, now).delivered).length;
