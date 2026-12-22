"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { accountFetch } from "@/lib/account-fetch";
import type { WalletTxn } from "@/lib/types-extras";

// The Pakkinti wallet as the server last sent it (src/server/wallet.ts). Refunds, top-ups and
// payments all happen on the server; a family sees its shared wallet here.

type ServerWallet = {
  balance: number;
  transactions: { id: string; at: number; amount: number; note: string }[];
  shared: { family: string; owner: string } | null;
  ownBalance?: number;
};

type WalletState = {
  balance: number;
  txns: WalletTxn[];
  shared: ServerWallet["shared"];
  ownBalance: number; // a member's own money, waiting while they use the family wallet
  load: () => Promise<void>;
  /** Returns an error message, or null when it worked. */
  addMoney: (amount: number, method: string) => Promise<string | null>;
  reset: () => void;
};

const EMPTY = { balance: 0, txns: [], shared: null, ownBalance: 0 };

export const useWallet = create<WalletState>()(
  persist(
    (set) => {
      const call = async (path: string, body?: unknown) => {
        const r = await accountFetch<ServerWallet>(path, { body });
        if (!r.ok) return r.error;
        set({
          balance: r.data.balance,
          txns: r.data.transactions.map((t) => ({ id: t.id, label: t.note, amount: t.amount, at: new Date(t.at).toISOString() })),
          shared: r.data.shared,
          ownBalance: r.data.ownBalance ?? 0,
        });
        return null;
      };
      return {
        ...EMPTY,
        load: async () => void (await call("/api/me/wallet")),
        addMoney: (amount, method) => call("/api/me/wallet/topup", { amount, method }),
        reset: () => set(EMPTY),
      };
    },
    { name: "kart-wallet-server", skipHydration: true },
  ),
);
