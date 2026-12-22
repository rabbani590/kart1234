import { SAMPLE_DATA } from "@/lib/sample-data";
import type { PayMode } from "@/lib/checkout/payments";
import { ApiError } from "./http";

export const cashfreeKeys = () => {
  const id = process.env.CASHFREE_APP_ID?.trim() || "";
  const secret = process.env.CASHFREE_SECRET_KEY?.trim() || "";
  if (!id || !secret) return null;
  // Cashfree's test keys take pretend money.
  return { id, secret, test: process.env.CASHFREE_ENV === "sandbox" || /^TEST/.test(id) || /_test_/.test(secret) };
};

/**
 * gateway: customers really pay, through Cashfree (src/server/payments.ts).
 * demo: paying is only pretended. Test copies of the site only, never the live one.
 * off: no online payment, so no order can be marked paid when no money moved.
 */
export function payMode(): PayMode {
  const keys = cashfreeKeys();
  if (keys && (!keys.test || SAMPLE_DATA)) return "gateway";
  return SAMPLE_DATA && process.env.PAYMENTS_MODE !== "live" ? "demo" : "off";
}

/** For the routes that pretend a payment. With real payments the money comes in through POST /api/payments. */
export function requireDemoPayments(message = "Online payments aren't connected yet. Please pay at the store.") {
  const mode = payMode();
  if (mode === "gateway") throw new ApiError(409, "payment_first", "Please pay online first. If this is the app, update it or use our website.");
  if (mode === "off") throw new ApiError(501, "payments_not_ready", message);
}
