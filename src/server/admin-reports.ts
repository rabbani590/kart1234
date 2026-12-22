// Store admin overview: today's sales, open orders, low stock, customers.
import { plainUnit, sizeId } from "@/lib/shops";
import { platformFeeOf } from "@/lib/pricing";
import { platformFeesByShop } from "@/lib/admin/platform-fees";
import { istHour } from "@/lib/store-rules";
import { getStore } from "./db";
import { ApiError } from "./http";
import { LOW_STOCK } from "./admin-catalog";
import { publicUser } from "./auth";
import { toApiOrder } from "./orders";
import { peopleTotals } from "./reports";
import { productsOf } from "./shop-items";
import { isOpen, statusOf } from "./store/types";

/** Midnight India time today, in ms. */
function startOfIstDay(now: number) {
  return now - istHour(now) * 3600_000 - (now % 60_000);
}

/** Admin: every shop's orders and the main shop's stock. Owner: pass their storeId. */
export async function dashboard(storeId?: string) {
  const now = Date.now();
  const since = startOfIstDay(now);
  const store = getStore();
  const [{ orders: today }, { orders: open, total: openCount }, stock, products, { total: customers }] = await Promise.all([
    store.allOrders({ limit: 1000, offset: 0, since, storeId }),
    store.allOrders({ limit: 20, offset: 0, status: "open", storeId }),
    store.stock(undefined, storeId),
    productsOf(storeId),
    store.listUsers({ limit: 1, offset: 0 }),
  ]);
  const live = today.filter((o) => !o.cancelledAt);
  const byStatus: Record<string, number> = {};
  for (const o of today) byStatus[statusOf(o)] = (byStatus[statusOf(o)] ?? 0) + 1;
  const low = products
    .map((p) => ({ productId: p.id, name: p.name, unit: p.unit, stock: stock[p.id] ?? 0 }))
    .filter((p) => p.stock <= LOW_STOCK)
    .sort((a, b) => a.stock - b.stock);
  return {
    today: {
      orders: today.length,
      revenue: live.reduce((n, o) => n + o.total, 0),
      platformFees: live.reduce((n, o) => n + platformFeeOf(o), 0),
      cancelled: today.length - live.length,
      averageOrder: live.length ? Math.round(live.reduce((n, o) => n + o.total, 0) / live.length) : 0,
      byStatus,
    },
    openOrders: { total: openCount, latest: open.filter((o) => isOpen(statusOf(o))).map((o) => toApiOrder(o, now, true)) },
    lowStock: { total: low.length, items: low.slice(0, 30) },
    customers,
    ...(storeId ? {} : { people: await peopleTotals() }),
  };
}

export async function customers(q: { search?: string | null; limit: number; offset: number }) {
  const { users, total } = await getStore().listUsers({ search: q.search ?? undefined, limit: q.limit, offset: q.offset });
  return { customers: users.map((u) => ({ ...publicUser(u), addresses: u.addresses.length, lastLoginAt: u.lastLoginAt ?? null })), total };
}

export async function customer(id: string) {
  const u = await getStore().findUser(id);
  if (!u) throw new ApiError(404, "not_found", "Customer not found.");
  const orders = await getStore().listOrders(u.id, 50);
  const now = Date.now();
  return { customer: { ...publicUser(u), addresses: u.addresses, lastLoginAt: u.lastLoginAt ?? null }, orders: orders.map((o) => toApiOrder(o, now, true)) };
}

/** One day's sales (India time): online orders and counter bills, ready for the report screen. */
export async function salesReport(date: string | null) {
  const now = Date.now();
  const day = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date(now + 5.5 * 3600_000).toISOString().slice(0, 10);
  const start = Date.parse(`${day}T00:00:00+05:30`);
  if (!Number.isFinite(start)) throw new ApiError(400, "bad_date", "date must be YYYY-MM-DD.");
  const end = start + 86400_000;
  const store = getStore();
  const [{ orders: all }, bills] = await Promise.all([store.allOrders({ limit: 5000, offset: 0, since: start }), store.counterBills({ since: start, until: end, limit: 5000 })]);
  const online = all.filter((o) => o.placedAt < end);
  const done = online.filter((o) => !o.cancelledAt);
  const payKey = (p: string) => (/cash/i.test(p) ? "Cash" : /upi/i.test(p) ? "UPI" : /card/i.test(p) ? "Card" : /wallet/i.test(p) ? "Wallet" : /khata/i.test(p) ? "Khata" : "Other");
  const byPayment: Record<string, number> = {};
  for (const o of done) byPayment[payKey(o.payment)] = (byPayment[payKey(o.payment)] ?? 0) + o.total;
  for (const b of bills) byPayment[b.payment] = (byPayment[b.payment] ?? 0) + b.total;
  const items = new Map<number, { productId: number; name: string; unit: string; qty: number; amount: number }>();
  const add = (l: { productId: number; name: string; unit: string; size?: string; extras?: string[]; qty: number; price: number }) => {
    const key = sizeId(l.productId);
      const e = items.get(key) ?? { productId: key, name: l.name, unit: plainUnit(l), qty: 0, amount: 0 };
    e.qty += l.qty;
    e.amount += l.qty * l.price;
    items.set(key, e);
  };
  done.forEach((o) => o.lines.forEach(add));
  bills.forEach((b) => b.lines.forEach(add));
  return {
    date: day,
    online: {
      orders: online.length,
      cancelled: online.length - done.length,
      total: done.reduce((t, o) => t + o.total, 0),
      deliveryAndHandling: done.reduce((t, o) => t + o.delivery + o.handling, 0),
      platformFees: done.reduce((t, o) => t + platformFeeOf(o), 0),
      platformFeesByShop: platformFeesByShop(done),
      refundsAtPacking: done.reduce((t, o) => t + (o.packRefund ?? 0), 0),
    },
    counter: { bills: bills.length, total: bills.reduce((t, b) => t + b.total, 0), discounts: bills.reduce((t, b) => t + b.discount, 0) },
    total: done.reduce((t, o) => t + o.total, 0) + bills.reduce((t, b) => t + b.total, 0),
    byPayment,
    items: [...items.values()].sort((a, b) => b.amount - a.amount),
    orders: online.map((o) => toApiOrder(o, now, true)),
    counterBills: bills,
  };
}
