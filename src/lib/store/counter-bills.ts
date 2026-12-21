"use client";

// Walk-in sales billed at the store counter (/admin/billing). Kept in this browser
// until the backend exists. Saving a bill takes the units off the shelf stock.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useCatalogAdmin } from "@/lib/store/catalog-admin";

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
        const { setStock } = useCatalogAdmin.getState();
        for (const l of input.lines) setStock(l.productId, Math.max(0, stockNow(l.productId) - l.qty));
        set((s) => ({ bills: [bill, ...s.bills] }));
        return bill;
      },
    }),
    { name: "kart-counter-bills" },
  ),
);
