"use client";

// Starts a real online payment and remembers the order's receipt while the shopper is away on
// the payment page. The page they come back to is /pay/[id] (components/pay/PayView.tsx).
import { apiFetch, type ApiResult } from "@/lib/backend";
import type { PlacedOrder } from "@/lib/store/checkout";

export type OnlinePayment = {
  id: string;
  purpose: "order" | "wallet" | "khata";
  amount: number;
  /** wallet: paid, but the order couldn't be placed, so the money is in the Pakkinti wallet. */
  status: "pending" | "paid" | "done" | "failed" | "wallet";
  orderId: string | null;
  message: string | null;
  test: boolean;
  sessionId: string | null;
};

const KEY = "kart-paying";
type Draft = { paymentId: string; receipt: Omit<PlacedOrder, "id"> };

export async function startOnlinePayment(body: { purpose: "order"; order: Record<string, unknown> } | { purpose: "wallet" | "khata"; amount: number }): Promise<ApiResult<{ payment: OnlinePayment }>> {
  return apiFetch<{ payment: OnlinePayment }>("/api/payments", { body });
}

export const fetchPayment = (id: string) => apiFetch<{ payment: OnlinePayment }>(`/api/payments/${encodeURIComponent(id)}`);

export function keepReceipt(paymentId: string, receipt: Draft["receipt"]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ paymentId, receipt } satisfies Draft));
  } catch {
    // Private window without storage: the order page still shows the order.
  }
}

/** The receipt of this payment's order, once. Null on another device, or when paid from the app. */
export function takeReceipt(paymentId: string): Draft["receipt"] | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? "null") as Draft | null;
    if (d?.paymentId !== paymentId) return null;
    localStorage.removeItem(KEY);
    return d.receipt;
  } catch {
    return null;
  }
}
