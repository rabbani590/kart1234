// Paying online. The customer pays first, and only then is the order placed (or the wallet or
// khata money added), so the store never sees an order nobody paid for.
// 1. startPayment checks everything, opens an order at Cashfree and gives back a page to pay on.
// 2. settlePayment asks Cashfree whether the money came. It runs when the customer comes back,
//    when Cashfree calls the webhook and when the customer opens their orders, whichever is first.
// If a paid order can't be placed any more (say the last packet was sold), the money goes to the
// customer's Pakkinti wallet at once.
import { randomBytes } from "node:crypto";
import { SITE_URL } from "@/lib/site";
import { sendRefunds } from "./bank-refunds";
import { cashfreeStatus, openCashfreeOrder } from "./cashfree";
import { sha256 } from "./crypto";
import { getStore, type UserRecord } from "./db";
import { ApiError } from "./http";
import { addPaidKhata, khataAmount } from "./khata";
import { billToPay, placeOrder, type Quote } from "./orders";
import { cashfreeKeys, payMode } from "./payments-mode";
import type { PaymentRecord } from "./store/payments";
import { addPaidMoney, topUpAmount } from "./wallet";
import { realSince } from "./wallet-real";

const MINUTES_TO_PAY = 20;
const CLAIM_MS = 90_000;
const DAY = 24 * 3600_000;

type PendingOrder = { body: Record<string, unknown>; bill: Quote };

/** What the customer's browser or app gets. The id is long and random; whoever has it may see this much. */
function view(p: PaymentRecord) {
  return {
    id: p.id,
    purpose: p.purpose,
    amount: p.amount,
    status: p.toWallet ? ("wallet" as const) : p.status,
    orderId: p.orderId ?? null,
    message: p.toWallet ?? null,
    expiresAt: p.expiresAt,
    test: p.test,
    payUrl: `${SITE_URL}/pay/${p.id}`,
    sessionId: p.status === "pending" ? p.sessionId : null,
  };
}

export async function startPayment(user: UserRecord, body: Record<string, unknown>) {
  if (payMode() !== "gateway") throw new ApiError(501, "payments_not_ready", "Online payment isn't connected yet. Please choose cash on delivery.");
  const recent = await getStore().hit(`pay:${user.id}`, 3600_000, 30);
  if (!recent.ok) throw new ApiError(429, "too_many", "Too many payments were started. Please try again in an hour.");

  await realSince(); // noted before any real money comes in

  let amount: number;
  let order: PendingOrder | undefined;
  if (body.purpose === "order") {
    const wanted = (body.order && typeof body.order === "object" ? body.order : {}) as Record<string, unknown>;
    const bill = await billToPay(user, wanted);
    if (bill.total < 1) throw new ApiError(400, "nothing_to_pay", "There is nothing to pay for this order. Please choose cash on delivery.");
    amount = bill.total;
    order = { body: wanted, bill };
  } else if (body.purpose === "wallet") amount = await topUpAmount(user, body.amount);
  else if (body.purpose === "khata") amount = await khataAmount(user, body.amount);
  else throw new ApiError(400, "bad_field", "purpose must be one of: order, wallet, khata.");

  const now = Date.now();
  const id = `pay_${randomBytes(18).toString("hex")}`;
  const expiresAt = now + MINUTES_TO_PAY * 60_000;
  const { sessionId } = await openCashfreeOrder({ id, amount, customer: sha256(user.id).slice(0, 32), phone: user.phone, expiresAt });
  const p: PaymentRecord = { id, userId: user.id, purpose: body.purpose, amount, status: "pending", createdAt: now, expiresAt, sessionId, test: !!cashfreeKeys()?.test, ...(order ? { order } : {}) };
  await getStore().addPayment(p);
  return view(p);
}

/** Looks at the payment and does what it was for, once. Null: no such payment. */
export async function settlePayment(id: string) {
  const store = getStore();
  const until = Date.now() + CLAIM_MS;
  let p = await store.payment(id);
  if (!p) return null;
  if (p.status === "done") return view(p);
  const claimed = await store.claimPayment(id, until);
  if (claimed === null) return null;
  if (claimed === "busy") return view(p); // another copy is at it; the next look shows the result
  p = claimed;
  try {
    if (p.status === "pending" || p.status === "failed") {
      const now = await cashfreeStatus(p.id, p.amount);
      if (now === "paid") {
        // Money that came after we gave up on it: the customer has moved on, so no surprise order.
        p = { ...p, ...(p.status === "failed" ? { toWallet: "The payment came through late." } : {}), status: "paid" };
        await store.savePayment(p, until, false);
      } else if (now === "over") {
        p = { ...p, status: "failed" };
        delete p.order;
      }
    }
    if (p.status === "paid") p = await fulfil(p);
    return view(p);
  } finally {
    await store.savePayment(p, until, true);
  }
}

async function fulfil(p: PaymentRecord): Promise<PaymentRecord> {
  const user = await getStore().findUser(p.userId);
  if (!user) {
    console.error(`[payments] ${p.id}: ₹${p.amount} was paid but the customer's account is gone. Refund it in the Cashfree dashboard.`);
    return p;
  }
  const done: PaymentRecord = { ...p, status: "done" };
  delete done.order;
  if (!p.toWallet) {
    if (p.purpose === "wallet") {
      await addPaidMoney(user, p.amount, "Added money online", p.id);
      return done;
    }
    if (p.purpose === "khata") {
      await addPaidKhata(user, p.amount, p.id);
      return done;
    }
    // An earlier try may have placed the order and stopped before noting it here.
    const placed = (await getStore().listOrders(user.id, 100)).find((o) => o.paymentId === p.id);
    if (placed) return { ...done, orderId: placed.id };
    const { body, bill } = p.order as PendingOrder;
    try {
      const o = await placeOrder(user, body, undefined, { paymentId: p.id, bill, at: p.createdAt });
      return { ...done, orderId: o.id };
    } catch (e) {
      if (!(e instanceof ApiError) || e.status >= 500) throw e; // our fault: tried again on the next look
      done.toWallet = e.message;
    }
  }
  await addPaidMoney(user, p.amount, "Money back for an order that couldn't be placed", p.id);
  return done;
}

/** Cashfree has news about a payment: it may be the money, or a refund that went through. */
export async function newsOf(id: string) {
  const p = await settlePayment(id);
  if (p?.orderId) await sendRefunds(p.orderId);
}

/** Payments the customer made but never came back from. Never throws: their orders must still open. */
export async function settleOpenPayments(user: UserRecord) {
  if (payMode() !== "gateway") return;
  try {
    const open = await getStore().openPayments(user.id, Date.now() - DAY);
    await Promise.all(open.slice(0, 3).map((p) => settlePayment(p.id)));
  } catch (e) {
    console.warn("[payments] could not check open payments", (e as Error).message);
  }
}
