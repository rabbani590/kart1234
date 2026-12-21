"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getWalletSeed } from "@/lib/api-extras-client";
import type { WalletTxn } from "@/lib/types-extras";

type WalletState = {
  txns: WalletTxn[];
  addMoney: (amount: number, method: string) => void;
  // Refunds (cancelled orders, missing items) land here instantly.
  credit: (amount: number, label: string) => void;
};

export const useWallet = create<WalletState>()(
  persist(
    (set) => ({
      txns: getWalletSeed(),
      credit: (amount, label) => {
        // Load saved history first so the refund is added to it, not to the sample.
        if (!useWallet.persist.hasHydrated()) void useWallet.persist.rehydrate();
        set((s) => ({ txns: [{ id: `r${Date.now()}`, label, amount, at: new Date().toISOString() }, ...s.txns] }));
      },
      addMoney: (amount, method) =>
        set((s) => ({
          txns: [
            { id: `w${Date.now()}`, label: `Added money via ${method}`, amount, at: new Date().toISOString() },
            ...s.txns,
          ],
        })),
    }),
    { name: "kart-wallet", skipHydration: true },
  ),
);

export const walletBalance = (txns: WalletTxn[]) => txns.reduce((sum, t) => sum + t.amount, 0);
