"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { accountFetch } from "@/lib/account-fetch";
import { KHATA_DEFAULT_LIMIT, KHATA_TRUSTED_ORDERS, type KhataPayment, type KhataPurchase, type KhataStatus } from "@/lib/khata";
import { hydrationHook } from "@/lib/store/hydrate";

// Khata (credit book): trusted regular customers buy now and settle at the end of
// the month, like at a kirana shop. The server keeps the book (src/server/khata.ts);
// this is the last copy it sent, so the page still opens when the internet is slow.

export { KHATA_DEFAULT_LIMIT, KHATA_PAYMENT, KHATA_TRUSTED_ORDERS } from "@/lib/khata";
export type { KhataPayment, KhataStatus } from "@/lib/khata";

export type KhataInfo = {
  status: KhataStatus;
  limit: number;
  name: string;
  phone: string;
  due: number;
  overdue: number;
  available: number;
  dueBy: number;
  spent: number;
  paid: number;
  advance: number; // paid more than bought
  appliedAt: number | null;
  approvedAt: number | null;
  purchases: KhataPurchase[];
  payments: KhataPayment[];
};

type KhataState = KhataInfo & {
  deliveredOrders: number;
  trustedAt: number;
  load: () => Promise<void>;
  /** These return an error message, or null when it worked. */
  apply: (name: string) => Promise<string | null>;
  pay: (amount: number, method: string) => Promise<string | null>;
  reset: () => void;
};

const EMPTY = {
  status: "none" as KhataStatus,
  limit: KHATA_DEFAULT_LIMIT,
  name: "",
  phone: "",
  due: 0,
  overdue: 0,
  available: 0,
  dueBy: 0,
  spent: 0,
  paid: 0,
  advance: 0,
  appliedAt: null,
  approvedAt: null,
  purchases: [],
  payments: [],
  deliveredOrders: 0,
  trustedAt: KHATA_TRUSTED_ORDERS,
};

export const useKhata = create<KhataState>()(
  persist(
    (set) => {
      const call = async (path: string, body?: unknown) => {
        const r = await accountFetch<{ khata: Partial<KhataState> }>(path, { body });
        if (r.ok) set(r.data.khata);
        return r.ok ? null : r.error;
      };
      return {
        ...EMPTY,
        load: async () => void (await call("/api/me/khata")),
        apply: (name) => call("/api/me/khata", { name }),
        pay: (amount, method) => call("/api/me/khata/pay", { amount, method }),
        reset: () => set(EMPTY),
      };
    },
    { name: "kart-khata-book", skipHydration: true },
  ),
);

export const useKhataHydrated = hydrationHook(useKhata, "kart-khata-book");
