// Real online payment. The customer pays on the payment company's page in the phone's browser (UPI apps need a
// real browser), and the server places the order or adds the money once it has come.
import { Linking, Platform } from "react-native";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, type ApiResult } from "./api";
import { useCart } from "./cart";
import { useSession } from "./session";
import { appStorage } from "./storage";
import type { AppConfig, PaymentKind } from "./types";

export const SIMULATED: PaymentKind[] = ["upi", "card", "netbanking", "wallet"]; // only on test copies of the server

/** gateway: real money. demo: pretend payments on a test copy. off: cash, khata and Pakkinti Wallet only. */
export const payMode = (c: AppConfig | null) =>
  c?.payments.online ? "gateway" : c?.payments.methods.some((m) => SIMULATED.includes(m.kind)) ? "demo" : "off";

/** Refunds of an order paid online go back to the bank, not to the Pakkinti wallet. */
export const paidOnline = (o: { payment: string }) => o.payment === "Paid online";

export type Payment = {
  id: string;
  purpose: "order" | "wallet" | "khata";
  amount: number;
  status: "pending" | "paid" | "done" | "wallet" | "failed"; // wallet: paid, but the order couldn't be placed
  orderId: string | null;
  message: string | null;
  payUrl: string;
};
type Wanted = { purpose: "order"; order: object } | { purpose: "wallet" | "khata"; amount: number };

type Pay = {
  payment: Payment | null; // kept on the phone, so it isn't forgotten if the app closes while paying
  cart: string; // what was in the cart for it
  start: (w: Wanted) => Promise<ApiResult<{ payment: Payment }>>;
  /** Asks the server whether the money came. */
  look: () => Promise<string | null>;
  drop: () => void;
};

const cartNow = () => JSON.stringify(useCart.getState().items);

export const usePay = create<Pay>()(
  persist(
    (set, get) => ({
      payment: null,
      cart: "",
      start: async (w) => {
        const r = await api<{ payment: Payment }>("/api/payments", { body: w });
        if (r.ok) {
          set({ payment: r.data.payment, cart: w.purpose === "order" ? cartNow() : "" });
          void openPayPage(r.data.payment);
        }
        return r;
      },
      look: async () => {
        const id = get().payment?.id;
        if (!id) return null;
        const r = await api<{ payment: Payment }>(`/api/payments/${id}`);
        const now = get();
        if (now.payment?.id !== id) return null; // closed meanwhile
        if (!r.ok) {
          if (r.status === 404) set({ payment: null });
          return r.error;
        }
        const was = now.payment.status;
        const p = r.data.payment;
        set({ payment: p });
        if (p.status === was || (p.status !== "done" && p.status !== "wallet")) return null;
        if (p.purpose === "order" && p.status === "done" && now.cart === cartNow()) useCart.getState().clear();
        void useSession.getState().refresh(); // the wallet may have changed
        return null;
      },
      drop: () => set({ payment: null, cart: "" }),
    }),
    { name: "kart-pay", storage: appStorage, partialize: ({ payment, cart }) => ({ payment, cart }) },
  ),
);

export async function openPayPage(p: Payment) {
  // A browser blocks new tabs opened after waiting, so its version of the app goes there in the same tab.
  if (Platform.OS === "web") return window.location.assign(`/pay/${p.id}`);
  await Linking.openURL(p.payUrl).catch(() => {});
}

// Another person's payment must not show after logging out.
useSession.subscribe((s, was) => {
  if (was.loggedIn && !s.loggedIn) usePay.getState().drop();
});
