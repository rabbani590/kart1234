// The admin's detailed report for a range of days (India time), worked out from the real
// orders, counter bills, customers, shops and riders. The one-day sales report for printing is
// in admin-reports.ts and counts sales the same way: every order that wasn't cancelled.
import { kindInfo } from "@/lib/shops";
import { platformFeeOf } from "@/lib/pricing";
import { serviceAreas } from "@/lib/data/serviceability";
import { getStore, type OrderRecord } from "./db";
import { ApiError } from "./http";
import { listRiders } from "./riders";
import { isOpen, MAIN_STORE, statusOf, storeIdOf } from "./store/types";
import { allStores, branches, localShops, mainEntry, MAIN_STORE_NAME } from "./stores";

const DAY = 86400_000;
const IST = 5.5 * 3600_000;
const MAX_DAYS = 366;
const PAGE = 1000;

const dayOf = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
const startOf = (day: string) => Date.parse(`${day}T00:00:00+05:30`);

function parseRange(from: string | null, to: string | null) {
  const today = dayOf(Date.now());
  const day = (v: string | null, field: string, fallback: string) => {
    if (!v) return fallback;
    const t = /^\d{4}-\d{2}-\d{2}$/.test(v) ? startOf(v) : NaN;
    if (!Number.isFinite(t) || dayOf(t) !== v) throw new ApiError(400, "bad_date", `${field} must be a date like 2026-12-31.`);
    return v;
  };
  const last = day(to, "to", today);
  const first = day(from, "from", dayOf(startOf(last) - 6 * DAY));
  const days = Math.round((startOf(last) - startOf(first)) / DAY) + 1;
  if (days < 1) throw new ApiError(400, "bad_date", "The first day must be before the last day.");
  if (days > MAX_DAYS) throw new ApiError(400, "bad_date", `Pick up to ${MAX_DAYS} days.`);
  return { from: first, to: last, days, start: startOf(first), end: startOf(last) + DAY };
}

async function ordersBetween(start: number, end: number) {
  const found = new Map<string, OrderRecord>(); // by number: an order placed meanwhile shifts the pages
  for (let offset = 0; ; offset += PAGE) {
    const { orders } = await getStore().allOrders({ since: start, limit: PAGE, offset });
    for (const o of orders) if (o.placedAt < end) found.set(o.id, o);
    if (orders.length < PAGE) return [...found.values()];
  }
}

const payKey = (p: string) => (/cash/i.test(p) ? "Cash" : /upi/i.test(p) ? "UPI" : /card/i.test(p) ? "Card" : /wallet/i.test(p) ? "Wallet" : /khata/i.test(p) ? "Khata" : "Other");
const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);

/** Adds up rows that share a key. */
function group<T, R extends object>(list: T[], key: (x: T) => string, start: (x: T) => R, add: (row: R, x: T) => void): R[] {
  const rows = new Map<string, R>();
  for (const x of list) {
    const k = key(x);
    let row = rows.get(k);
    if (!row) rows.set(k, (row = start(x)));
    add(row, x);
  }
  return [...rows.values()];
}

/** How many customers, shops and riders there are now. */
export async function peopleTotals() {
  const [{ total: customers }, stores, riders] = await Promise.all([getStore().listUsers({ limit: 1, offset: 0 }), allStores(), listRiders()]);
  const shops = localShops(stores);
  return {
    customers,
    shops: {
      total: shops.length,
      on: shops.filter((s) => s.active).length,
      byKind: group(shops, (s) => s.kind, (s) => ({ kind: s.kind, name: kindInfo(s.kind)?.name ?? s.kind, count: 0 }), (r) => void r.count++).sort((a, b) => b.count - a.count),
    },
    branches: 1 + branches(stores).filter((s) => s.active).length, // with the main store
    riders: { total: riders.length, canLogIn: riders.filter((r) => r.active).length, online: riders.filter((r) => r.active && r.online).length },
  };
}

export async function report(q: { from: string | null; to: string | null }) {
  const range = parseRange(q.from, q.to);
  const { start, end } = range;
  const store = getStore();
  const before = start - (end - start);
  const [people, fetched, bills, joined, stores, riders] = await Promise.all([
    peopleTotals(),
    ordersBetween(before, end),
    store.counterBills({ since: before, until: end, limit: 100_000 }),
    store.joinedBetween(start, end),
    allStores(),
    store.riders(),
  ]);
  const orders = fetched.filter((o) => o.placedAt >= start);
  const counter = bills.filter((b) => b.at >= start);
  const done = orders.filter((o) => !o.cancelledAt);
  const delivered = done.filter((o) => statusOf(o) === "delivered");
  const earlier = fetched.filter((o) => o.placedAt < start && !o.cancelledAt);
  const buyers = [...new Set(done.map((o) => o.userId))];
  const first = await store.firstOrders(buyers);

  const storeName = (o: OrderRecord) => {
    const id = storeIdOf(o);
    return stores.find((s) => s.id === id)?.name ?? o.shop?.name ?? (id === MAIN_STORE ? (mainEntry(stores)?.name ?? MAIN_STORE_NAME) : id);
  };
  const riderOf = (o: OrderRecord) => (o.dispatch && !o.dispatch.failed ? o.dispatch.riderId : "");
  const minutes = delivered.flatMap((o) => (o.fulfilment?.deliveredAt && !o.slot ? [(o.fulfilment.deliveredAt - o.placedAt) / 60_000] : []));

  const days = Array.from({ length: range.days }, (_, i) => ({ day: dayOf(start + i * DAY), orders: 0, cancelled: 0, online: 0, counter: 0, newCustomers: 0 }));
  const at = new Map(days.map((d) => [d.day, d]));
  for (const o of orders) {
    const d = at.get(dayOf(o.placedAt))!;
    if (o.cancelledAt) d.cancelled++;
    else {
      d.orders++;
      d.online += o.total;
    }
  }
  for (const b of counter) at.get(dayOf(b.at))!.counter += b.total;
  for (const t of joined) at.get(dayOf(t))!.newCustomers++;

  const online = sum(done, (o) => o.total);
  const counterTotal = sum(counter, (b) => b.total);
  type Item = { name: string; unit: string; qty: number; amount: number };
  const lines = [...done.flatMap((o) => o.lines), ...counter.flatMap((b) => b.lines)];
  const issues = orders.flatMap((o) => o.issues ?? []);

  return {
    range: { from: range.from, to: range.to, days: range.days },
    people,
    customers: { new: joined.length, ordered: buyers.length, firstTime: buyers.filter((id) => (first[id] ?? 0) >= start).length },
    sales: {
      total: online + counterTotal,
      online,
      counter: counterTotal,
      counterBills: counter.length,
      orders: done.length,
      delivered: delivered.length,
      open: done.filter((o) => isOpen(statusOf(o))).length,
      cancelled: orders.length - done.length,
      average: done.length ? Math.round(online / done.length) : 0,
      // The same number of days just before, to compare with.
      before: { total: sum(earlier, (o) => o.total) + sum(bills.filter((b) => b.at < start), (b) => b.total), orders: earlier.length },
    },
    money: {
      platformFees: sum(done, platformFeeOf),
      deliveryFees: sum(done, (o) => o.delivery + o.handling + sum((o.fees ?? []).filter((f) => f.key !== "platform"), (f) => f.amount)),
      tips: sum(done, (o) => o.tip ?? 0),
      discounts: sum(done, (o) => o.discount ?? 0) + sum(counter, (b) => b.discount),
      missingItemRefunds: sum(done, (o) => o.packRefund ?? 0),
      problemRefunds: sum(issues.filter((i) => i.status === "refunded"), (i) => i.refund),
    },
    problems: { reported: issues.length, waiting: issues.filter((i) => i.status === "review").length },
    minutesToDeliver: minutes.length ? Math.round(sum(minutes, (m) => m) / minutes.length) : null, // orders for a later time are left out
    byDay: days,
    byStore: group(orders, storeIdOf, (o) => ({ id: storeIdOf(o), name: storeName(o), local: !!o.shop, orders: 0, cancelled: 0, sales: 0, platformFees: 0 }), (r, o) => {
      if (o.cancelledAt) return void r.cancelled++;
      r.orders++;
      r.sales += o.total;
      r.platformFees += platformFeeOf(o);
    }).sort((a, b) => b.sales - a.sales),
    byArea: group(done, (o) => o.areaId ?? "", (o) => ({ id: o.areaId ?? "", name: serviceAreas.find((a) => a.id === o.areaId)?.name ?? (o.areaId || "Not known"), orders: 0, sales: 0 }), (r, o) => {
      r.orders++;
      r.sales += o.total;
    }).sort((a, b) => b.sales - a.sales),
    byPayment: group([...done.map((o) => ({ p: payKey(o.payment), n: o.total })), ...counter.map((b) => ({ p: b.payment as string, n: b.total }))], (x) => x.p, (x) => ({ payment: x.p, count: 0, amount: 0 }), (r, x) => {
      r.count++;
      r.amount += x.n;
    }).sort((a, b) => b.amount - a.amount),
    byRider: group(delivered.filter(riderOf), riderOf, (o) => ({ id: riderOf(o), name: riders.find((r) => r.id === riderOf(o))?.name ?? riderOf(o), deliveries: 0 }), (r) => void r.deliveries++).sort((a, b) => b.deliveries - a.deliveries),
    cancelReasons: group(orders.filter((o) => o.cancelledAt), (o) => `${o.cancel?.by}|${o.cancel?.reason}`, (o) => ({ reason: o.cancel?.reason || "No reason given", by: o.cancel?.by ?? "store", count: 0 }), (r) => void r.count++).sort((a, b) => b.count - a.count),
    products: group(lines, (l) => String(l.productId), (l): Item => ({ name: l.name, unit: l.unit, qty: 0, amount: 0 }), (r, l) => {
      r.qty += l.qty;
      r.amount += l.qty * l.price;
    }).sort((a, b) => b.amount - a.amount).slice(0, 200),
  };
}
