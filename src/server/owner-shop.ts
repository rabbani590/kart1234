// Store owner app: home screen, order details, stock counts, refund requests and sales.
// Orders, products, settings and khata use the same code as the admin. Every function takes
// the owner's storeId and sees only that shop's orders and stock.
import { giveBack, sendRefundsSoon } from "./bank-refunds";
import { storeState } from "@/lib/store-rules";
import { dashboard } from "./admin-reports";
import { getStore, type OrderRecord } from "./db";
import { ApiError, int, str } from "./http";
import { listKhatas } from "./khata";
import { inShop, storeOrder, toApiOrder } from "./orders";
import { MAX_ITEM_ID, plainUnit, sizeId } from "@/lib/shops";
import { getSettings } from "./settings";
import { productsOf } from "./shop-items";
import { shopHours } from "./shops";
import { MAIN_STORE, statusOf, storeIdOf } from "./store/types";
import { isLocalShop, storeById } from "./stores";

const DAY = 86400_000;
const IST = 5.5 * 3600_000;
const REVIEW_DAYS = 60; // refund requests are looked for in orders this recent

/** Midnight in India at the start of the day `now` is in. */
export const istDay = (now: number) => Math.floor((now + IST) / DAY) * DAY - IST;
const istDate = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);

/** Whether customers can order right now, and until when. */
export async function storeStatus(storeId: string = MAIN_STORE) {
  const settings = await getSettings();
  const s = storeState(settings, Date.now());
  const shop = storeId === MAIN_STORE ? null : await storeById(storeId);
  if (isLocalShop(shop)) {
    // Its own hours: Pakkinti Basket's opening times and "close the store" are not the shop's.
    const h = shopHours(shop, Date.now());
    return { open: h.open, closedBy: shop.closed ? "owner" : h.inHours ? null : "hours", opensAt: h.opensAt, closesAt: h.closesAt };
  }
  if (shop?.closed) return { open: false, closedBy: "owner", opensAt: s.opensAt, closesAt: s.closesAt };
  return { open: s.open, closedBy: s.why ?? null, opensAt: s.opensAt, closesAt: s.closesAt };
}

export async function ownerHome(storeId: string) {
  const [{ today, openOrders, lowStock }, store, refunds, khatas, fresh] = await Promise.all([
    dashboard(storeId),
    storeStatus(storeId),
    refundRequests(storeId),
    storeId === MAIN_STORE ? listKhatas() : Promise.resolve([]), // khata is the main store's (owner-powers.ts)
    getStore().allOrders({ limit: 1, offset: 0, status: "new", storeId }),
  ]);
  return {
    store,
    today,
    openOrders,
    lowStock,
    waiting: {
      newOrders: fresh.total,
      refundRequests: refunds.length,
      khataRequests: khatas.filter((k) => k.status === "pending").length,
    },
  };
}

/** One order, with who to call about it. */
export async function ownerOrder(id: string, storeId: string) {
  const order = await storeOrder(id, storeId);
  const u = order.userId ? await getStore().findUser(order.userId) : null;
  return { order, customer: u ? { id: u.id, name: u.name ?? null, phone: u.phone } : null };
}

/**
 * Stock for one or many products: `qty` sets it after a count, `add` puts new units on
 * top (or takes damaged ones off, when negative) without losing sales made meanwhile.
 */
export async function updateStock(body: Record<string, unknown>, storeId: string) {
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 200) {
    throw new ApiError(400, "bad_field", "items must be a list of 1 to 200 products.");
  }
  const byId = new Map((await productsOf(storeId, true)).map((p) => [p.id, p]));
  const changes = (body.items as unknown[]).map((raw) => {
    const x = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const productId = int(x.productId, "productId", 1, MAX_ITEM_ID);
    if (!byId.get(productId)) throw new ApiError(404, "not_found", `Product ${productId} not found.`);
    if ((x.qty === undefined) === (x.add === undefined)) throw new ApiError(400, "bad_field", "Send either qty or add for each product.");
    return x.qty !== undefined
      ? { productId, qty: int(x.qty, "qty", 0, 100_000) }
      : { productId, add: int(x.add, "add", -100_000, 100_000) };
  });
  const store = getStore();
  for (const c of changes) {
    if (c.qty !== undefined) await store.setStock(c.productId, c.qty, storeId);
    else await store.addStock(c.productId, c.add, storeId);
  }
  const stock = await store.stock([...new Set(changes.map((c) => c.productId))], storeId);
  return Object.entries(stock).map(([id, n]) => ({ productId: Number(id), name: byId.get(Number(id))!.name, stock: n }));
}

// ---------- Refund requests ----------

/** Problem reports too big to refund automatically, oldest first. */
export async function refundRequests(storeId?: string) {
  const orders = await getStore().ordersSince(Date.now() - REVIEW_DAYS * DAY);
  return orders
    .filter((o) => !storeId || storeIdOf(o) === storeId)
    .flatMap((o) =>
      (o.issues ?? [])
        .filter((i) => i.status === "review")
        .map((i) => ({ orderId: o.id, userId: o.userId, item: o.lines.find((l) => l.productId === i.productId)?.name ?? "", payment: o.payment, orderTotal: o.total, issue: i })),
    )
    .sort((a, b) => a.issue.at - b.issue.at);
}

/** Approve pays the refund (all of it, or `amount`); decline closes the request. */
export async function answerRefund(orderId: string, issueId: string, body: Record<string, unknown>, storeId?: string) {
  const action = str(body.action, "action", { max: 10 });
  if (action !== "approve" && action !== "decline") throw new ApiError(400, "bad_field", "action must be approve or decline.");
  const order = await getStore().changeOrder(orderId, null, (o) => {
    if (!inShop(o, storeId)) throw new ApiError(404, "not_found", "Order not found.");
    const issue = o.issues?.find((i) => i.id === issueId);
    if (!issue) throw new ApiError(404, "not_found", "Refund request not found.");
    if (issue.status !== "review") throw new ApiError(409, "already_answered", "This refund request is already answered.");
    const refund = action === "approve" ? int(body.amount, "amount", 1, Math.max(1, issue.refund), issue.refund) : 0;
    const status = action === "approve" ? ("refunded" as const) : ("declined" as const);
    const answered = { ...o, issues: o.issues!.map((i) => (i.id === issueId ? { ...i, status, refund } : i)) };
    return giveBack(answered, refund, `Refund: ${o.lines.find((l) => l.productId === issue.productId)?.name ?? "item"}, order #${o.id}`);
  });
  if (!order) throw new ApiError(404, "not_found", "Order not found.");
  sendRefundsSoon(order);
  return toApiOrder(order, Date.now(), true);
}

// ---------- Sales ----------

const refundsOf = (o: OrderRecord) => (o.issues ?? []).filter((i) => i.status === "refunded").reduce((n, i) => n + i.refund, 0);

/** Sales for the last `days` days in India time, today included. Cancelled orders don't count. */
export async function sales(days: number, storeId?: string) {
  const now = Date.now();
  const from = istDay(now) - (days - 1) * DAY;
  const all = (await getStore().ordersSince(from)).filter((o) => !storeId || storeIdOf(o) === storeId);
  const orders = all.filter((o) => !o.cancelledAt);

  const byDay = new Map(Array.from({ length: days }, (_, i) => [istDate(from + i * DAY), { orders: 0, sales: 0 }]));
  const byPayment = new Map<string, { orders: number; sales: number }>();
  const byProduct = new Map<number, { productId: number; name: string; unit: string; qty: number; sales: number }>();
  let total = 0;
  let refunds = 0;
  let cashToCollect = 0;
  for (const o of orders) {
    total += o.total;
    refunds += refundsOf(o);
    if (o.paymentKind === "cod" && statusOf(o) !== "delivered") cashToCollect += o.total;
    const kind = o.paymentKind ?? "other";
    const d = byDay.get(istDate(o.placedAt));
    const p = byPayment.get(kind) ?? { orders: 0, sales: 0 };
    byPayment.set(kind, p);
    for (const row of d ? [d, p] : [p]) {
      row.orders++;
      row.sales += o.total;
    }
    for (const l of o.lines) {
      const key = sizeId(l.productId);
      const t = byProduct.get(key) ?? { productId: key, name: l.name, unit: plainUnit(l), qty: 0, sales: 0 };
      t.qty += l.qty;
      t.sales += l.qty * l.price;
      byProduct.set(key, t);
    }
  }
  return {
    days,
    from: istDate(from),
    to: istDate(now),
    orders: orders.length,
    cancelled: all.length - orders.length,
    sales: total,
    refunds,
    net: total - refunds,
    averageOrder: orders.length ? Math.round(total / orders.length) : 0,
    cashToCollect, // cash on delivery orders not delivered yet
    byDay: [...byDay].map(([date, v]) => ({ date, ...v })),
    byPayment: [...byPayment].map(([kind, v]) => ({ kind, ...v })).sort((a, b) => b.sales - a.sales),
    topProducts: [...byProduct.values()].sort((a, b) => b.sales - a.sales).slice(0, 20),
  };
}
