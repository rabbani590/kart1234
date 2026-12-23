// Money back for orders paid online: it returns to the card, UPI or bank account it came from.
// The refund is written on the order in the same step that cancels it, settles the packing or
// approves the request, so it can't get lost. Cashfree is told after that, and asked again later
// until it says the money has gone. If Cashfree refuses, the customer gets it in the Pakkinti wallet.
import { after } from "next/server";
import type { BankRefund } from "@/lib/orders";
import { cashfreeRefund } from "./cashfree";
import { getStore, newId } from "./db";
import { notifyRefundToWallet } from "./notify";
import { payMode } from "./payments-mode";
import type { OrderChange, OrderRecord } from "./store/types";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** `order` as changed, with `amount` going back the way the customer paid. */
export function giveBack(order: OrderRecord, amount: number, note?: string): Omit<OrderChange, "restock"> {
  if (order.paymentKind === "khata") return { order, refund: amount, refundTo: "khata", refundNote: note };
  if (!order.paymentId || amount <= 0) return { order, refund: amount, refundTo: "wallet", refundNote: note };
  const now = Date.now();
  const r: BankRefund = { id: newId("ref"), amount, at: now, status: "waiting" };
  return { order: { ...order, bankRefunds: [...(order.bankRefunds ?? []), r], refundDue: now } };
}

/** Tells Cashfree about the order's refunds, or asks how they stand. Safe to run twice at once. */
export async function sendRefunds(orderId: string) {
  const store = getStore();
  const o = await store.findOrder(orderId);
  if (!o?.paymentId || payMode() !== "gateway") return;
  for (const r of o.bankRefunds ?? []) {
    if (r.status === "done" || r.status === "wallet") continue;
    let now: "sent" | "done" | "refused" | null = null;
    try {
      now = await cashfreeRefund(o.paymentId, r);
    } catch (e) {
      console.error(`[refunds] a refund could not be sent to Cashfree yet, trying again later: ${(e as Error).message}`);
    }
    let moved = false;
    const saved = await store.changeOrder(orderId, null, (o) => {
      const mine = o.bankRefunds?.find((x) => x.id === r.id);
      if (!mine || mine.status === "done" || mine.status === "wallet") return { order: o }; // another copy was first
      moved = now === "refused";
      const tries = (mine.tries ?? 0) + 1;
      const next: BankRefund = { ...mine, tries, status: now === "refused" ? "wallet" : (now ?? mine.status) };
      const bankRefunds = o.bankRefunds!.map((x) => (x.id === r.id ? next : x));
      const order: OrderRecord = { ...o, bankRefunds };
      if (bankRefunds.some((x) => x.status === "waiting" || x.status === "sent")) {
        order.refundDue = Date.now() + (now ? Math.min(12, tries) * HOUR : Math.min(6 * HOUR, 5 * MINUTE * 2 ** Math.min(tries, 8)));
      } else delete order.refundDue;
      return { order, ...(moved ? { refund: mine.amount, refundTo: "wallet" as const, refundNote: `Refund: the bank could not take it, order #${o.id}` } : {}) };
    });
    if (moved && saved) await notifyRefundToWallet(saved, r.amount);
  }
}

/** Once the answer is on its way, so nobody waits for Cashfree. */
export function sendRefundsSoon(o: OrderRecord) {
  if (o.refundDue) after(() => sendRefunds(o.id).catch((e) => console.error("[refunds] failed", e)));
}

/** Refunds that are due another try or another look. Called by the site watch every few minutes. */
export async function sendDueRefunds() {
  if (payMode() !== "gateway") return;
  const store = getStore();
  if (!(await store.hit("refund-round", MINUTE, 1)).ok) return;
  for (const id of await store.refundsDue(Date.now(), 20)) await sendRefunds(id);
}
