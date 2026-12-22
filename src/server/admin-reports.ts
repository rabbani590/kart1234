// Store admin overview: today's sales, open orders, low stock, customers.
import { istHour } from "@/lib/store-rules";
import { catalog } from "./catalog";
import { getStore } from "./db";
import { ApiError } from "./http";
import { LOW_STOCK } from "./admin-catalog";
import { publicUser } from "./auth";
import { toApiOrder } from "./orders";
import { isOpen, statusOf } from "./store/types";

/** Midnight India time today, in ms. */
function startOfIstDay(now: number) {
  return now - istHour(now) * 3600_000 - (now % 60_000);
}

export async function dashboard() {
  const now = Date.now();
  const since = startOfIstDay(now);
  const store = getStore();
  const [{ orders: today }, { orders: open, total: openCount }, stock, { products }, { total: customers }] = await Promise.all([
    store.allOrders({ limit: 1000, offset: 0, since }),
    store.allOrders({ limit: 20, offset: 0, status: "open" }),
    store.stock(),
    catalog(),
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
      cancelled: today.length - live.length,
      averageOrder: live.length ? Math.round(live.reduce((n, o) => n + o.total, 0) / live.length) : 0,
      byStatus,
    },
    openOrders: { total: openCount, latest: open.filter((o) => isOpen(statusOf(o))).map((o) => toApiOrder(o, now, true)) },
    lowStock: { total: low.length, items: low.slice(0, 30) },
    customers,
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
