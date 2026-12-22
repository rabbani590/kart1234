// Store owner app: customers (CRM). Who buys, how often, who has gone quiet, who owes
// khata money, and the store's own notes about them.
import { plainUnit, sizeId } from "@/lib/shops";
import { areaForAddress } from "@/lib/data/serviceability";
import { publicUser } from "./auth";
import { customerNotes, saveCustomerNote } from "./customer-notes";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { listKhatas } from "./khata";
import { inShop, toApiOrder } from "./orders";
import { MAIN_STORE } from "./store/types";
import { isLocalShop, storeById, storeForArea } from "./stores";

const DAY = 86400_000;
export const REGULAR_ORDERS = 3; // this many orders in REGULAR_DAYS makes a regular
const REGULAR_DAYS = 60;
export const QUIET_DAYS = 30; // no order for this long: worth a call

export const CUSTOMER_GROUPS = ["all", "new", "regular", "quiet", "khata"] as const;
export const CUSTOMER_SORTS = ["recent", "spent", "orders"] as const;
type Group = (typeof CUSTOMER_GROUPS)[number];
type Sort = (typeof CUSTOMER_SORTS)[number];

/** What one customer bought. Cancelled orders don't count. */
function totals(all: OrderRecord[]) {
  const orders = all.filter((o) => !o.cancelledAt);
  const times = orders.map((o) => o.placedAt);
  const spent = orders.reduce((n, o) => n + o.total, 0);
  return {
    orders: orders.length,
    cancelled: all.length - orders.length,
    spent,
    averageOrder: orders.length ? Math.round(spent / orders.length) : 0,
    firstOrderAt: times.length ? Math.min(...times) : null,
    lastOrderAt: times.length ? Math.max(...times) : null,
  };
}

function groupsOf(orders: OrderRecord[], khataDue: number, now: number) {
  const kept = orders.filter((o) => !o.cancelledAt);
  const last = Math.max(0, ...kept.map((o) => o.placedAt));
  const groups: Group[] = [];
  if (kept.length <= 1) groups.push("new");
  if (kept.filter((o) => now - o.placedAt < REGULAR_DAYS * DAY).length >= REGULAR_ORDERS) groups.push("regular");
  if (last && now - last > QUIET_DAYS * DAY) groups.push("quiet");
  if (khataDue > 0) groups.push("khata");
  return groups;
}

// Many customers never type their name in the profile, but do on a delivery address.
const nameOf = (u: UserRecord) => u.name || u.addresses.find((a) => a.name)?.name || null;

/** storeId: only that shop's orders count. Other shops list only customers who ordered from them; the main shop lists everyone. */
export async function ownerCustomers(q: { search?: string | null; group: string; sort: string; limit: number; offset: number; storeId?: string }) {
  if (!CUSTOMER_GROUPS.includes(q.group as Group)) throw new ApiError(400, "bad_field", `group must be one of: ${CUSTOMER_GROUPS.join(", ")}.`);
  if (!CUSTOMER_SORTS.includes(q.sort as Sort)) throw new ApiError(400, "bad_field", `sort must be one of: ${CUSTOMER_SORTS.join(", ")}.`);
  const now = Date.now();
  const store = getStore();
  const [{ users: all }, allOrders, khatas, notes] = await Promise.all([store.listUsers({ limit: 100_000, offset: 0 }), store.ordersSince(0), khatasFor(q.storeId), customerNotes(q.storeId)]);
  const orders = allOrders.filter((o) => inShop(o, q.storeId));
  const byUser = new Map<string, OrderRecord[]>();
  for (const o of orders) byUser.set(o.userId, [...(byUser.get(o.userId) ?? []), o]);
  const users = !q.storeId || q.storeId === MAIN_STORE ? all : all.filter((u) => byUser.has(u.id));
  const due = new Map(khatas.map((k) => [k.userId, k.due]));

  const everyone = users.map((u) => {
    const mine = byUser.get(u.id) ?? [];
    const khataDue = due.get(u.id) ?? 0;
    const { orders: count, spent, lastOrderAt } = totals(mine);
    return {
      id: u.id,
      name: nameOf(u),
      phone: u.phone,
      createdAt: u.createdAt,
      orders: count,
      spent,
      lastOrderAt,
      khataDue,
      groups: groupsOf(mine, khataDue, now),
      note: notes[u.id]?.text ?? null,
    };
  });
  const counts = Object.fromEntries(CUSTOMER_GROUPS.map((g) => [g, g === "all" ? everyone.length : everyone.filter((c) => c.groups.includes(g)).length])) as Record<Group, number>;

  const s = q.search?.trim().toLowerCase();
  const list = everyone
    .filter((c) => q.group === "all" || c.groups.includes(q.group as Group))
    .filter((c) => !s || c.phone.includes(s.replace(/\s/g, "")) || (c.name ?? "").toLowerCase().includes(s) || (c.note ?? "").toLowerCase().includes(s));
  const rank = {
    recent: (c: (typeof list)[number]) => c.lastOrderAt ?? c.createdAt,
    spent: (c: (typeof list)[number]) => c.spent,
    orders: (c: (typeof list)[number]) => c.orders,
  }[q.sort as Sort];
  list.sort((a, b) => rank(b) - rank(a));
  return { customers: list.slice(q.offset, q.offset + q.limit), total: list.length, counts };
}

/** Khata belongs to the main shop: other shops don't see who owes what. */
const khatasFor = async (storeId = MAIN_STORE) => (storeId === MAIN_STORE ? listKhatas() : []);

/** Other shops see only the addresses they deliver to, not the customer's whole address book. */
async function addressesFor(u: UserRecord, storeId = MAIN_STORE) {
  if (storeId === MAIN_STORE) return u.addresses;
  const own = await storeById(storeId);
  const shops = await Promise.all(
    u.addresses.map(async (a) => {
      const area = areaForAddress(a.pincode, [a.line1, a.area, a.city].join(", "));
      if (isLocalShop(own)) return area && own.areaIds.includes(area.id) ? own.id : null;
      return area && (await storeForArea(area.id)).id;
    }),
  );
  return u.addresses.filter((_, i) => shops[i] === storeId);
}

async function findCustomer(id: string) {
  const u = await getStore().findUser(id);
  if (!u || u.phone.startsWith("deleted:")) throw new ApiError(404, "not_found", "Customer not found.");
  return u;
}

export async function ownerCustomer(id: string, storeId?: string) {
  const u = await findCustomer(id);
  const now = Date.now();
  const [allOrders, khatas, notes] = await Promise.all([getStore().listOrders(id, 500), khatasFor(storeId), customerNotes(storeId)]);
  const orders = allOrders.filter((o) => inShop(o, storeId));
  if (storeId && storeId !== MAIN_STORE && !orders.length) throw new ApiError(404, "not_found", "Customer not found.");
  const khata = khatas.find((k) => k.userId === id) ?? null;

  const bought = new Map<number, { productId: number; name: string; icon: string; unit: string; qty: number; orders: number }>();
  for (const o of orders) {
    if (o.cancelledAt) continue;
    for (const l of o.lines) {
      const key = sizeId(l.productId);
      const b = bought.get(key) ?? { productId: key, name: l.name, icon: l.icon, unit: plainUnit(l), qty: 0, orders: 0 };
      b.qty += l.qty;
      b.orders++;
      bought.set(key, b);
    }
  }
  return {
    customer: { ...publicUser(u), ...(storeId && storeId !== MAIN_STORE && { email: null }), name: nameOf(u), addresses: await addressesFor(u, storeId), lastLoginAt: u.lastLoginAt ?? null },
    stats: totals(orders),
    groups: groupsOf(orders, khata?.due ?? 0, now),
    buysMost: [...bought.values()].sort((a, b) => b.orders - a.orders || b.qty - a.qty).slice(0, 8),
    khata,
    note: notes[id] ?? null,
    orders: orders.slice(0, 50).map((o) => toApiOrder(o, now, true)),
  };
}

export async function setCustomerNote(id: string, text: unknown, storeId?: string) {
  await findCustomer(id);
  return saveCustomerNote(id, str(text, "note", { max: 500, required: false }), storeId);
}
