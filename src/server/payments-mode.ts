import { ApiError } from "./http";

export const onlinePayments = () => process.env.PAYMENTS_MODE !== "live";

/**
 * Money that comes in from outside (wallet top-ups, khata or orders paid online) is only pretended
 * for now. PAYMENTS_MODE=live switches the pretending off, so nobody can add free money
 * before a real gateway (Razorpay, Cashfree) confirms the payment here.
 */
export function requireDemoPayments(message = "Online payments aren't connected yet. Please pay at the store.") {
  if (!onlinePayments()) {
    throw new ApiError(501, "payments_not_ready", message);
  }
}
