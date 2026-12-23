// Money between Pakkinti Basket and the local shops: what each shop has earned, what it already
// holds, and what was paid either way. What a shop earned is worked out from its delivered orders,
// so nothing can drift; only the payments and where to pay are stored ("shop_money:<store id>").
// Like rider pay, this only records payments. It never moves money.
//
// Who gets what from a local shop's order:
// - The shop: its items, less anything missing at packing and refunds approved later.
// - Pakkinti Basket: the platform fee, and the delivery charges, out of which it pays the rider.
// - An order the customer collects, or that the shop brought itself: the shop gets everything but the platform fee.
import { platformFeeOf } from "@/lib/pricing";
import { logChange } from "./changes";
import { getStore, newId, type OrderRecord } from "./db";
import { ApiError, int, str } from "./http";
import { isCod } from "./orders";
import { checkPayout, payoutFields, payoutOf } from "./partners";
import { incentivesIn, paySummaries } from "./rider-pay";
import { BASE_KM, BASE_PAY, PER_KM_PAY } from "./rider-orders";
import { listRiders } from "./riders";
import type { PayoutDetails } from "./store/partners-types";
import { statusOf } from "./store/types";
import { allStores, isLocalShop, localShops, storeById, type LocalShop } from "./stores";

const IST = 5.5 * 3600_000;
const DAY = 86400_000;

/** to_shop: Pakkinti Basket paid the shop. from_shop: the shop paid Pakkinti Basket. */
type Direction = "to_shop" | "from_shop";
type Payment = {
  id: string;
  at: number;
  amount: number;
  direction: Direction;
  method: "cash" | "upi" | "bank";
  note?: string;
  by: string;
  cancelled?: { at: number; by: string };
};
type MoneyDoc = { payments: Payment[]; payTo?: PayoutDetails };
const KEY = (shopId: string) => `shop_money:${shopId}`;
const load = async (shopId: string): Promise<MoneyDoc> => (await getStore().getDoc<MoneyDoc>(KEY(shopId))) ?? { payments: [] };

// ---------- One order ----------

const deliveredAt = (o: OrderRecord) => o.fulfilment?.deliveredAt ?? o.placedAt;
const refunded = (o: OrderRecord) => (o.packRefund ?? 0) + (o.issues ?? []).reduce((n, i) => n + (i.status === "refunded" ? i.refund : 0), 0);
const riderPart = (o: OrderRecord) => (o.dispatch ? o.dispatch.payout + (o.tip ?? 0) : 0); // as in riderTrips()

/** The shop handed it over itself: the customer came for it, or the owner marked it delivered and no rider had it. */
function byShop(o: OrderRecord) {
  if (o.pickup) return true;
  const rode = !!o.dispatch?.pickedAt && !o.dispatch.failed;
  return !rode && o.statusHistory?.findLast((h) => h.status === "delivered")?.by === "owner";
}

/** `share` is the shop's part; `held` is the customer's cash the shop took itself. */
export function shopPart(o: OrderRecord) {
  const own = byShop(o);
  const feeOff = o.platformFee?.paidBy === "shop" ? o.platformFee.amount : 0; // not on the customer's bill
  const inBill = feeOff ? 0 : platformFeeOf(o);
  const gross = own ? o.total - inBill : o.subtotal;
  return { share: gross - refunded(o) - feeOff, held: own && isCod(o) ? o.total - (o.packRefund ?? 0) : 0 };
}

// ---------- One shop ----------

const valid = (d: MoneyDoc) => d.payments.filter((p) => !p.cancelled);
const paidOut = (d: MoneyDoc) => valid(d).reduce((n, p) => n + (p.direction === "to_shop" ? p.amount : -p.amount), 0);

function sumParts(orders: OrderRecord[]) {
  const t = { orders: orders.length, share: 0, held: 0 };
  for (const o of orders) {
    const p = shopPart(o);
    t.share += p.share;
    t.held += p.held;
  }
  return t;
}

async function book(shop: LocalShop) {
  const [orders, doc] = await Promise.all([getStore().deliveredOf(shop.id), load(shop.id)]);
  const t = sumParts(orders);
  const paid = paidOut(doc);
  return { ...t, list: orders, doc, paid, due: t.share - t.held - paid };
}

async function findShop(id: string) {
  const s = await storeById(id);
  if (!isLocalShop(s)) throw new ApiError(404, "not_found", "Local shop not found.");
  return s;
}

/** What the admin and the shop's owner see. `due` above 0: Pakkinti Basket pays the shop; below 0: the shop pays. */
async function view(shop: LocalShop) {
  const b = await book(shop);
  return {
    shop: { id: shop.id, name: shop.name, phone: shop.phone, ownerName: shop.owner.name },
    payTo: b.doc.payTo ?? (await payoutOf("store", shop.applicationId)),
    orders: b.orders,
    earned: b.share, // the shop's part of every delivered order
    held: b.held, // customers' cash the shop took itself
    paid: b.paid, // paid to the shop, less what the shop paid back
    due: b.due,
    recent: b.list
      .sort((x, y) => deliveredAt(y) - deliveredAt(x))
      .slice(0, 50)
      .map((o) => ({ id: o.id, at: deliveredAt(o), bill: o.total, refunds: refunded(o), payment: o.payment, ...shopPart(o) })),
    payments: b.doc.payments,
  };
}

export async function shopMoney(id: string) {
  const v = await view(await findShop(id));
  return { ...v, payments: v.payments.map((p) => ({ ...p, note: p.note ?? "", cancelled: p.cancelled ?? null })) };
}

/** The same for the shop's owner: payments recorded by mistake and who recorded them are left out. */
export async function ownerMoney(id: string) {
  const v = await view(await findShop(id));
  return {
    ...v,
    payments: v.payments.filter((p) => !p.cancelled).map(({ id, at, amount, direction, method, note }) => ({ id, at, amount, direction, method, note: note ?? "" })),
  };
}

const METHODS: Payment["method"][] = ["cash", "upi", "bank"];

export async function recordShopPayment(id: string, body: Record<string, unknown>, by: string) {
  const amount = int(body.amount, "amount", 1, 10_000_000);
  const method = body.method as Payment["method"];
  if (!METHODS.includes(method)) throw new ApiError(400, "bad_field", "method must be cash, upi or bank.");
  const direction = body.direction as Direction;
  if (direction !== "to_shop" && direction !== "from_shop") throw new ApiError(400, "bad_field", "direction must be to_shop or from_shop.");
  const note = str(body.note, "note", { max: 100, required: false });
  const { share, held } = await book(await findShop(id));
  // Checked and saved in one step, so pressing twice can't record more than is owed.
  await getStore().updateDoc<MoneyDoc, void>(KEY(id), (cur) => {
    const d = cur ?? { payments: [] };
    const due = (share - held - paidOut(d)) * (direction === "to_shop" ? 1 : -1);
    if (amount > due) {
      const who = direction === "to_shop" ? "You owe this shop" : "This shop owes you";
      throw new ApiError(409, "too_much", due > 0 ? `${who} only ₹${due}.` : `${who} nothing now.`, { due: Math.max(0, due) });
    }
    return { value: { ...d, payments: [{ id: newId("pay"), at: Date.now(), amount, direction, method, ...(note ? { note } : {}), by }, ...d.payments] }, result: undefined };
  });
  return shopMoney(id);
}

/** Takes back a payment recorded by mistake. The admin still sees it, crossed out. */
export async function cancelShopPayment(id: string, paymentId: string, by: string) {
  await findShop(id);
  await getStore().updateDoc<MoneyDoc, void>(KEY(id), (cur) => {
    if (!cur || !valid(cur).some((p) => p.id === paymentId)) throw new ApiError(404, "not_found", "Payment not found.");
    return { value: { ...cur, payments: cur.payments.map((p) => (p.id === paymentId ? { ...p, cancelled: { at: Date.now(), by } } : p)) }, result: undefined };
  });
  return shopMoney(id);
}

/** Where the shop wants to be paid. Logged without the numbers, so a changed account can be noticed. */
export async function setShopPayout(id: string, body: Record<string, unknown>) {
  const shop = await findShop(id);
  const payTo = payoutFields(body);
  checkPayout(payTo);
  await getStore().updateDoc<MoneyDoc, void>(KEY(id), (cur) => ({ value: { ...(cur ?? { payments: [] }), payTo }, result: undefined }));
  await logChange({ kind: "store", what: `${shop.name}: UPI or bank details`, ref: id, storeId: id, fields: [{ field: "payment details", from: null, to: "changed" }] });
}

/** The shop's account is being deleted: its UPI or bank details go, the payments stay for the accounts. */
export const removePayout = (id: string) =>
  getStore().updateDoc<MoneyDoc, void>(KEY(id), (cur) => ({ value: { payments: cur?.payments ?? [] }, result: undefined }));

// ---------- The admin's money page ----------

function monthRange(month: string | null) {
  const m = month || new Date(Date.now() + IST).toISOString().slice(0, 7);
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(m)) throw new ApiError(400, "bad_field", "month must look like 2026-12.");
  const [y, n] = m.split("-").map(Number);
  return { month: m, from: Date.UTC(y, n - 1, 1) - IST, to: Date.UTC(y, n, 1) - IST };
}

/** How the customers' bills of these orders split up. */
function split(orders: OrderRecord[]) {
  const t = { orders: orders.length, customers: 0, shops: 0, riders: 0, you: 0 };
  for (const o of orders) {
    t.customers += o.total - refunded(o);
    if (o.shop) t.shops += shopPart(o).share;
    t.riders += riderPart(o);
  }
  t.you = t.customers - t.shops - t.riders;
  return t;
}

/** Who has to be paid now, and how one month's delivered orders split between shops, riders and Pakkinti Basket. */
export async function moneyOverview(monthSent: string | null) {
  const { month, from, to } = monthRange(monthSent);
  const store = getStore();
  const [stores, shown, records, placed] = await Promise.all([allStores(), listRiders(), store.riders(), store.ordersSince(from - 3 * DAY)]); // ordered up to 3 days before
  const mine = records.filter((r) => shown.some((x) => x.id === r.id));
  const [books, pay, incentives] = await Promise.all([Promise.all(localShops(stores).map(async (s) => ({ s, b: await book(s) }))), paySummaries(mine), incentivesIn(month, mine)]);
  const orders = placed.filter((o) => statusOf(o) === "delivered" && deliveredAt(o) >= from && deliveredAt(o) < to);
  return {
    shops: books.map(({ s, b }) => ({ id: s.id, name: s.name, orders: b.orders, earned: b.share, held: b.held, paid: b.paid, due: b.due })).sort((a, b) => b.due - a.due),
    riders: shown.map((r) => ({ id: r.id, name: r.name, due: pay.get(r.id)?.due ?? 0, cashInHand: r.cashInHand })).sort((a, b) => b.due - a.due),
    month: { month, local: split(orders.filter((o) => o.shop)), own: split(orders.filter((o) => !o.shop)), incentives },
    rates: { riderBase: BASE_PAY, riderBaseKm: BASE_KM, riderPerKm: PER_KM_PAY },
  };
}
