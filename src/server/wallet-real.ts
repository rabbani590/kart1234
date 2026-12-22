// While the live site was being tried out, anyone could add pretend money to their wallet, and
// cancelling an order "paid" by UPI refunded money that never came. That part of a balance must
// not buy anything. Nothing is deleted: it is left out of the balance people see and spend.
import { getStore, type OrderRecord } from "./db";
import { payMode } from "./payments-mode";

const KEY = "real_money_since";

/** When this site stopped pretending payments (noted the first time it is needed). */
export async function realSince(): Promise<number> {
  const at = await getStore().getDoc<number>(KEY);
  return at ?? getStore().updateDoc<number, number>(KEY, (cur) => ({ value: cur ?? Date.now(), result: cur ?? Date.now() }));
}

/** Rupees of this wallet's balance that nobody ever paid. */
export async function pretendMoney(userId: string): Promise<number> {
  if (payMode() === "demo") return 0;
  const since = await realSince();
  const all = await getStore().walletHistory(userId);
  if (!all.length) return 0;
  const refunded = (o: OrderRecord | null) => !!o && (o.paymentKind === "cod" || o.paymentKind === "khata" || !!o.paymentId || (o.paymentKind === "kart_wallet" && o.placedAt >= since));
  let pretend = 0;
  for (const t of all) {
    if (t.id.startsWith("pay_")) continue; // paid online (payments.ts)
    if (t.amount < 0) {
      if (t.at < since) pretend = Math.max(0, pretend + t.amount); // the pretend money went first
      continue;
    }
    const orderId = /^Refund\b.*#(\w+)/.exec(t.note)?.[1];
    const real = orderId ? refunded(await getStore().findOrder(orderId)) : t.at >= since;
    if (!real) pretend += t.amount;
  }
  return pretend;
}

/** The part of `balance` that can be spent. */
export const realBalance = async (userId: string, balance: number) => (balance > 0 ? Math.max(0, balance - (await pretendMoney(userId))) : balance);
