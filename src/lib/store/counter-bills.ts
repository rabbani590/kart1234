"use client";

// Walk-in sales billed at the store counter (/admin/billing). Saved on the server
// (POST /api/admin/counter-bills, which also takes the units off the shelf) and kept here
// for the invoice screen. Bills made on other devices are loaded by pullCounterBills().
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCatalogAdmin } from "@/lib/store/catalog-admin";
import { apiFetch } from "@/lib/backend";

export type BillLine = { productId: number; name: string; icon: string; unit: string; price: number; mrp: number; qty: number };
export type PayMode = "Cash" | "UPI" | "Card";

export type CounterBill = {
  id: string; // e.g. B-0007
  at: number;
  lines: BillLine[];
  subtotal: number;
  discount: number; // extra discount given at the counter (₹)
  total: number;
  saved: number; // vs MRP, including the discount
  payment: PayMode;
  customer?: string; // name or phone, optional
  cashier: string;
  serverId?: string; // the bill number on the server, when it differs from this device's
};

type State = {
  bills: CounterBill[]; // newest first
  saveBill: (b: Omit<CounterBill, "id" | "at" | "subtotal" | "total" | "saved">, stockNow: (id: number) => number) => CounterBill;
};

export const useCounterBills = create<State>()(
  persist(
    (set, get) => ({
      bills: [],
      saveBill: (input, stockNow) => {
        const subtotal = input.lines.reduce((s, l) => s + l.price * l.qty, 0);
        const mrp = input.lines.reduce((s, l) => s + l.mrp * l.qty, 0);
        const discount = Math.min(Math.max(0, Math.round(input.discount)), subtotal);
        const n = get().bills.length + 1;
        const bill: CounterBill = {
          ...input,
          id: `B-${String(n).padStart(4, "0")}`,
          at: Date.now(),
          subtotal,
          discount,
          total: subtotal - discount,
          saved: mrp - subtotal + discount,
        };
        // Shelf count on this device right away; the server takes the same units off its own stock.
        const now = Date.now();
        useCatalogAdmin.setState((c) => ({
          stock: { ...c.stock, ...Object.fromEntries(input.lines.map((l) => [l.productId, { qty: Math.max(0, stockNow(l.productId) - l.qty), setAt: now }])) },
        }));
        set((s) => ({ bills: [bill, ...s.bills] }));
        void apiFetch<{ bill: CounterBill }>("/api/admin/counter-bills", {
          body: { lines: input.lines.map((l) => ({ productId: l.productId, qty: l.qty })), discount, payment: input.payment, customer: input.customer },
        }).then((r) => {
          if (r.ok) set((s) => ({ bills: s.bills.map((b) => (b === bill || b.id === bill.id ? { ...b, serverId: r.data.bill.id } : b)) }));
        });
        return bill;
      },
    }),
    { name: "kart-counter-bills" },
  ),
);

/** Counter bills from the server (other devices too), added to this device's list. */
export async function pullCounterBills() {
  const r = await apiFetch<{ bills: CounterBill[] }>("/api/admin/counter-bills?limit=300");
  if (!r.ok) return;
  useCounterBills.setState((s) => {
    const known = new Set(s.bills.flatMap((b) => (b.serverId ? [b.serverId] : [])));
    const fresh = r.data.bills.filter((b) => !known.has(b.id)).map((b) => ({ ...b, serverId: b.id }));
    return fresh.length ? { bills: [...s.bills, ...fresh].sort((a, b) => b.at - a.at) } : {};
  });
}
