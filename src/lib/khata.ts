// Khata (credit book) rules shared by the shop and the backend. No "use client" here,
// so the server can run the same sums.
export const KHATA_PAYMENT = "Pakkinti Basket Khata · pay by month end";
export const KHATA_DEFAULT_LIMIT = 2000;
export const KHATA_TRUSTED_ORDERS = 3; // delivered orders that auto-approve a request

export type KhataStatus = "none" | "pending" | "approved" | "paused";
export type KhataPayment = { id: string; amount: number; at: number; method: string; by?: "customer" | "store" };
export type KhataPurchase = { id: string; placedAt: number; total: number };

const IST = 5.5 * 3_600_000;

/** First moment of this month, India time. */
export function startOfMonthIST(now: number) {
  const d = new Date(now + IST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - IST;
}

/** Last day of this month at 00:00, India time. */
export function endOfMonthIST(now: number) {
  const d = new Date(now + IST);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0) - IST;
}

/** `bought` holds the khata orders that were not cancelled. */
export function khataSummary(bought: KhataPurchase[], payments: KhataPayment[], limit: number, now: number) {
  const spent = bought.reduce((n, o) => n + o.total, 0);
  const paid = payments.reduce((n, p) => n + p.amount, 0);
  const due = Math.max(0, spent - paid);
  const advance = Math.max(0, paid - spent);
  // Anything bought before this month and still unpaid is overdue.
  const monthStart = startOfMonthIST(now);
  const before = bought.filter((o) => o.placedAt < monthStart).reduce((n, o) => n + o.total, 0);
  const overdue = Math.max(0, before - paid);
  return { spent, paid, due, advance, overdue, available: Math.max(0, limit - due), dueBy: endOfMonthIST(now) };
}
