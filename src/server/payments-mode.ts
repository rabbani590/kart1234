import { ApiError } from "./http";

/**
 * Money that comes in from outside (wallet top-ups, khata paid by UPI) is only pretended
 * for now. PAYMENTS_MODE=live switches the pretending off, so nobody can add free money
 * before a real gateway (Razorpay, Cashfree) confirms the payment here.
 */
export function requireDemoPayments() {
  if (process.env.PAYMENTS_MODE === "live") {
    throw new ApiError(501, "payments_not_ready", "Online payments aren't connected yet. Please pay at the store.");
  }
}
