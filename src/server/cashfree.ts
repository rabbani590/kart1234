// The two Cashfree calls Pakkinti Basket needs: open an order to be paid, and ask how it stands.
import { ApiError } from "./http";
import { cashfreeKeys } from "./payments-mode";
import { SITE_URL } from "@/lib/site";

const VERSION = "2025-01-01";

const failed = () => new ApiError(502, "payment_unavailable", "Online payment isn't working right now. Please try again, or choose cash on delivery.");

type CashfreeOrder = { order_id?: string; order_status?: string; order_amount?: number; order_currency?: string; payment_session_id?: string; message?: string; code?: string };

async function call(path: string, body?: unknown): Promise<CashfreeOrder> {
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
  const data = ((await res.json().catch(() => null)) ?? {}) as CashfreeOrder;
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
