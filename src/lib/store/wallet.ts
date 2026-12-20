"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getWalletSeed } from "@/lib/api-extras-client";
import type { WalletTxn } from "@/lib/types-extras";

type WalletState = {
  txns: WalletTxn[];
  addMoney: (amount: number, method: string) => void;
};

export const useWallet = create<WalletState>()(
  persist(
    (set) => ({
      txns: getWalletSeed(),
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
