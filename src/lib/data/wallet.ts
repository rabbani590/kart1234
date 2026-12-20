import type { WalletTxn } from "@/lib/types-extras";

// Opening state for the mock wallet. The client store adds top-ups on top of this.
export const walletSeed: WalletTxn[] = [
  { id: "w1", label: "Cashback on order #KRT10471", amount: 25, at: "2026-12-18T20:45:00+05:30" },
  { id: "w2", label: "Paid for order #KRT10471", amount: -142, at: "2026-12-18T20:10:00+05:30" },
  { id: "w3", label: "Refund for missing curd, order #KRT10455", amount: 38, at: "2026-12-16T12:05:00+05:30" },
  { id: "w4", label: "Added money via UPI", amount: 300, at: "2026-12-15T09:30:00+05:30" },
  { id: "w5", label: "Welcome bonus", amount: 50, at: "2026-12-14T10:00:00+05:30" },
];
