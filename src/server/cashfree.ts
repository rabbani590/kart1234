// The Cashfree calls Pakkinti Basket needs: open an order to be paid, ask how it stands, and give money back.
import { ApiError } from "./http";
import { cashfreeKeys } from "./payments-mode";
import { SITE_URL } from "@/lib/site";

const VERSION = "2025-01-01";

const failed = () => new ApiError(502, "payment_unavailable", "Online payment isn't working right now. Please try again, or choose cash on delivery.");

type CashfreeOrder = { order_id?: string; order_status?: string; order_amount?: number; order_currency?: string; payment_session_id?: string; message?: string; code?: string };
type CashfreeRefund = { refund_id?: string; refund_amount?: number; refund_status?: string };

async function call<T = CashfreeOrder>(path: string, body?: unknown): Promise<T> {
  const keys = cashfreeKeys();
  if (!keys) throw failed();
  const base = process.env.CASHFREE_API_URL || (keys.test ? "https://sandbox.cashfree.com/pg" : "https://api.cashfree.com/pg");
  let res: Response;
  try {
    res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: { accept: "application/json", "content-type": "application/json", "x-api-version": VERSION, "x-client-id": keys.id, "x-client-secret": keys.secret },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
  } catch (e) {
    console.error("[payments] no answer from Cashfree:", (e as Error).name);
    throw failed();
  }
  const data = ((await res.json().catch(() => null)) ?? {}) as T & { code?: string; message?: string };
  if (!res.ok) {
    console.error("[payments] Cashfree said no:", res.status, data.code ?? "", data.message ?? "");
    throw failed();
  }
  return data;
}

export async function openCashfreeOrder(o: { id: string; amount: number; customer: string; phone: string; expiresAt: number }) {
  const r = await call("/orders", {
    order_id: o.id,
    order_amount: o.amount,
    order_currency: "INR",
    customer_details: { customer_id: o.customer, customer_phone: o.phone },
    order_expiry_time: new Date(o.expiresAt).toISOString(),
    order_meta: {
      return_url: `${SITE_URL}/pay/${o.id}?back=1`,
      ...(SITE_URL.startsWith("https://") ? { notify_url: `${SITE_URL}/api/payments/webhook` } : {}),
    },
  });
  if (!r.payment_session_id) throw failed();
  return { sessionId: r.payment_session_id };
}

/** Only Cashfree's own answer counts as paid: never what a browser, app or webhook says. */
export async function cashfreeStatus(id: string, amount: number): Promise<"paid" | "open" | "over"> {
  const r = await call(`/orders/${encodeURIComponent(id)}`);
  if (r.order_status === "PAID") {
    if (r.order_id === id && Number(r.order_amount) === amount && r.order_currency === "INR") return "paid";
    console.error(`[payments] ${id}: Cashfree has a different amount or order. Look at it in the Cashfree dashboard.`);
    throw failed();
  }
  return r.order_status === "EXPIRED" || r.order_status === "TERMINATED" ? "over" : "open";
}

/**
 * Sends a refund, or finds out how it stands. The refund's own id makes a second try the same
 * refund at Cashfree, never another one. Throws when Cashfree can't say.
 */
export async function cashfreeRefund(paymentId: string, r: { id: string; amount: number; status: string }): Promise<"sent" | "done" | "refused"> {
  const path = `/orders/${encodeURIComponent(paymentId)}/refunds`;
  const look = () => call<CashfreeRefund>(`${path}/${encodeURIComponent(r.id)}`);
  const found =
    r.status === "sent"
      ? await look()
      : await call<CashfreeRefund>(path, { refund_id: r.id, refund_amount: r.amount, refund_note: "Refund from Pakkinti Basket", refund_speed: "STANDARD" }).catch(look); // it may have got there on an earlier try
  if (found.refund_id !== r.id || Number(found.refund_amount) !== r.amount) throw failed();
  if (found.refund_status === "SUCCESS") return "done";
  return ["CANCELLED", "REJECTED", "FAILED"].includes(found.refund_status ?? "") ? "refused" : "sent";
}
