// Store kept in one JSON file. Used when no database is set (local development, or
// before Supabase is connected). On Vercel the file lives in /tmp, which is wiped now
// and then and is separate for each server copy, so data there is not reliable.
import fs from "node:fs";
import path from "node:path";
import { accountsJson, addKhataPayment, checkCharge, deleteAccounts, khataOf, moveWallet, takeCharge, type AccountsData } from "./accounts-json";
import { reviewsJson, type ReviewsData } from "./reviews-json";
import { baseId } from "@/lib/shops";
import { paymentsJson, type PaymentsData } from "./payments";
import { complaintsJson, type ComplaintsData } from "./complaints-json";
import { deleteReferrals, opsJson, type OpsData } from "./ops-json";
import { partnersJson, type PartnersData } from "./partners-json";
import { ridersJson, type RidersData } from "./riders-json";
import { seedData } from "./seed";
import { triesJson } from "./tries-json";
import { deleteRunningLowJson, runningLowJson, type RunningLowData } from "./running-low";
import { deleteRepeatsJson, repeatsJson, type RepeatsData } from "./repeats";
import { deleteIdentitiesJson, identitiesJson, type IdentitiesData } from "./identities";
import {
  isOpen,
  newId,
  MAIN_STORE,
  OutOfStock,
  storeIdOf,
  randomOrderId,
  statusOf,
  type AppNotification,
  type CounterBill,
  type Device,
  type OrderRecord,
  type Store,
  type UserRecord,
  type WaChat,
  type WalletTxn,
  deletedPhone,
  isDeleted,
  scrubOrder,
} from "./types";

type Data = AccountsData & RidersData & PartnersData & PaymentsData & ReviewsData & OpsData & ComplaintsData & IdentitiesData & RepeatsData & RunningLowData & {
  version: 2;
  docs?: Record<string, unknown>;
  devices?: Device[];
  notifications?: AppNotification[]; // newest first
  waChats?: Record<string, { chat: WaChat | null; busyUntil: number }>;
  users: UserRecord[];
  orders: OrderRecord[]; // newest first
  txns: (WalletTxn & { userId: string })[]; // newest first
  stock: Record<number, number>; // the main shop
  storeStock?: Record<string, Record<number, number>>; // other shops, by store id
  counterBills?: CounterBill[]; // newest first
};

/** One shop's stock; other shops start with an empty shelf. */
function shelf(d: Data, storeId?: string): Record<number, number> {
  if (!storeId || storeId === MAIN_STORE) return d.stock;
  d.storeStock ??= {};
  return (d.storeStock[storeId] ??= {});
}

function fresh(): Data {
  const s = seedData();
  return { version: 2, ...s };
}

function dataFile() {
  if (process.env.KART_DATA_FILE) return process.env.KART_DATA_FILE;
  if (process.env.VERCEL) return "/tmp/kart-db.json";
  return path.join(process.cwd(), ".data", "kart-db.json");
}

// Kept on globalThis so `next dev` hot reloads don't drop the data.
const g = globalThis as unknown as { __kartJson?: Data };

function load(): Data {
  if (g.__kartJson) return g.__kartJson;
  let data: Data | null = null;
  try {
    const raw = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ dataFile(), "utf8"));
    if (raw?.version === 2) data = raw;
  } catch {
    // No file yet: start from the dummy data.
  }
  g.__kartJson = data ?? fresh();
  if (!data) save();
  return g.__kartJson;
}

function save() {
  try {
    const file = dataFile();
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify(g.__kartJson));
    fs.renameSync(/*turbopackIgnore: true*/ tmp, file);
  } catch (e) {
    console.warn("[pakkinti-basket] could not save data file:", (e as Error).message);
  }
}

// Changes run synchronously, so two requests never interleave.
function write<T>(fn: (d: Data) => T): T {
  const d = load();
  const r = fn(d);
  save();
  return r;
}

const copy = <T>(x: T): T => structuredClone(x);

function user(d: Data, id: string) {
  const u = d.users.find((x) => x.id === id);
  if (!u) throw new Error("user not found");
  return u;
}

export const jsonStore: Store = {
  kind: "json",
  ...accountsJson(load, write),
  ...ridersJson(load, write),
  ...paymentsJson(load, write),
  ...reviewsJson(load, write),
  ...partnersJson(load, write),
  ...complaintsJson(load, write),
  ...opsJson(load, write),
  ...triesJson(),
  ...identitiesJson(write),
  ...runningLowJson(write),
  ...repeatsJson(load, write),
  async counts() {
    const d = load();
    return { users: d.users.length, orders: d.orders.length };
  },
  async findUser(id) {
    const u = load().users.find((x) => x.id === id);
    return u && !isDeleted(u) ? copy(u) : null;
  },
  async loginPhone(phone) {
    return write((d) => {
      const now = Date.now();
      let u = d.users.find((x) => x.phone === phone);
      const isNew = !u;
      if (!u) {
        u = { id: newId("usr"), phone, createdAt: now, addresses: [], wallet: 0 };
        d.users.push(u);
      }
      u.lastLoginAt = now;
      return { user: copy(u), isNew };
    });
  },
  async updateUser(id, patch) {
    return write((d) => {
      const u = user(d, id);
      if (patch.name !== undefined) u.name = patch.name ?? undefined;
      if (patch.email !== undefined) u.email = patch.email ?? undefined;
      return copy(u);
    });
  },
  async changeAddresses(userId, fn) {
    return write((d) => {
      const u = user(d, userId);
      const { list, result } = fn(copy(u.addresses));
      u.addresses = list;
      return result;
    });
  },
  async wallet(userId) {
    const d = load();
    return { balance: user(d, userId).wallet, transactions: copy(d.txns.filter((t) => t.userId === userId)).map(({ userId: _u, ...t }) => (void _u, t)) };
  },
  async stock(ids, storeId) {
    const s = shelf(load(), storeId);
    if (!ids) return { ...s };
    return Object.fromEntries(ids.map((id) => [id, s[id] ?? 0]));
  },
  async recentOrderTimes(since, limit) {
    return load().orders.filter((o) => o.placedAt >= since && !o.cancelledAt && !o.repeat).map((o) => o.placedAt).sort((a, b) => b - a).slice(0, limit);
  },
  async ordersSince(ms) {
    return copy(load().orders.filter((o) => o.placedAt >= ms));
  },
  async listOrders(userId, limit) {
    return copy(load().orders.filter((o) => o.userId === userId).slice(0, limit));
  },
  async getOrder(userId, id) {
    const o = load().orders.find((x) => x.id === id && x.userId === userId);
    return o ? copy(o) : null;
  },
  async findOrder(id) {
    const o = load().orders.find((x) => x.id === id);
    return o ? copy(o) : null;
  },
  async createOrder(items, make, charge, storeId) {
    return write((d) => {
      const stock = shelf(d, storeId);
      const short = Object.entries(items)
        .map(([id, qty]) => ({ productId: Number(id), wanted: qty, available: stock[Number(id)] ?? 0 }))
        .filter((x) => x.available < x.wanted);
      if (short.length) throw new OutOfStock(short);
      if (charge) checkCharge(d, charge);
      for (const [id, qty] of Object.entries(items)) stock[Number(id)] -= qty;
      const taken = new Set(d.orders.map((o) => o.id));
      let id: string;
      do id = randomOrderId();
      while (taken.has(id));
      const order = make(id);
      d.orders.unshift(order);
      if (charge) takeCharge(d, charge, id);
      return copy(order);
    });
  },
  async changeOrder(id, userId, decide) {
    return write((d) => {
      const i = d.orders.findIndex((x) => x.id === id && (userId === null || x.userId === userId));
      if (i < 0) return null;
      const { order, refund = 0, refundTo = "wallet", refundNote = `Refund for cancelled order #${id}`, restock = false } = decide(copy(d.orders[i]));
      d.orders[i] = order;
      if (restock) {
        const stock = shelf(d, storeIdOf(order));
        for (const l of order.lines) if (!l.unstocked) stock[baseId(l.productId)] = (stock[baseId(l.productId)] ?? 0) + l.qty;
      }
      if (refund && refundTo === "khata") addKhataPayment(d, order.userId, { id: newId("kp"), amount: refund, at: Date.now(), method: refundNote, by: "store" });
      else if (refund) {
        // A family pays from the owner's wallet; if that account is gone, the customer gets the money.
        const payee = d.users.some((u) => u.id === order.walletUserId && u.phone !== deletedPhone(u.id)) ? order.walletUserId! : order.userId;
        moveWallet(d, payee, refund, refundNote);
      }
      return copy(order);
    });
  },
  async allOrders({ limit, offset, status, since, storeId }) {
    let list = load().orders;
    if (storeId) list = list.filter((o) => storeIdOf(o) === storeId);
    if (since) list = list.filter((o) => o.placedAt >= since);
    if (status === "open") list = list.filter((o) => isOpen(statusOf(o)));
    else if (status) list = list.filter((o) => statusOf(o) === status);
    return { orders: copy(list.slice(offset, offset + limit)), total: list.length };
  },
  async deliveredOf(storeId) {
    return copy(load().orders.filter((o) => storeIdOf(o) === storeId && statusOf(o) === "delivered"));
  },
  async createCounterBill(make) {
    return write((d) => {
      const bill = make(`B-${String((d.counterBills?.length ?? 0) + 1).padStart(4, "0")}`);
      for (const l of bill.lines) d.stock[l.productId] = Math.max(0, (d.stock[l.productId] ?? 0) - l.qty);
      d.counterBills = [bill, ...(d.counterBills ?? [])];
      return copy(bill);
    });
  },
  async couponUses() {
    const out: Record<string, { uses: number; discount: number }> = {};
    for (const o of load().orders) {
      if (!o.coupon || o.cancelledAt) continue;
      const c = (out[o.coupon] ??= { uses: 0, discount: 0 });
      c.uses++;
      c.discount += o.discount ?? 0;
    }
    return out;
  },
  async counterBills({ since = 0, until = Infinity, limit }) {
    return copy((load().counterBills ?? []).filter((b) => b.at >= since && b.at < until).slice(0, limit));
  },
  async setStock(productId, qty, storeId) {
    write((d) => void (shelf(d, storeId)[productId] = Math.max(0, qty)));
  },
  async addStock(productId, units, storeId) {
    write((d) => {
      const s = shelf(d, storeId);
      s[productId] = Math.max(0, (s[productId] ?? 0) + units);
    });
  },
  async listUsers({ search, limit, offset }) {
    const q = search?.trim().toLowerCase();
    const list = load().users.filter((u) => !isDeleted(u)).filter((u) => !q || u.phone.includes(q) || (u.name ?? "").toLowerCase().includes(q));
    return { users: copy(list.slice(offset, offset + limit)), total: list.length };
  },
  async findUserByPhone(phone) {
    const u = load().users.find((x) => x.phone === phone);
    return u ? copy(u) : null;
  },
  async deleteUser(id, check) {
    write((d) => {
      const u = user(d, id);
      check?.(copy(u), copy(d.orders.filter((o) => o.userId === id)), khataOf(d, id));
      deleteAccounts(d, id);
      for (const x of Object.values(d.payments ?? {})) if (x.p.userId === id) delete x.p.order; // the address
      deleteReferrals(d, id);
      deleteIdentitiesJson(d, id);
      deleteRunningLowJson(d, id);
      deleteRepeatsJson(d, id);
      d.users[d.users.indexOf(u)] = { id, phone: deletedPhone(id), createdAt: u.createdAt, addresses: [], wallet: 0 };
      d.orders = d.orders.map((o) => (o.userId === id ? scrubOrder(o) : o));
      // The stars stay; the name and the words go.
      for (const r of d.reviews ?? []) {
        if (r.userId !== id) continue;
        delete r.text;
        delete r.name;
      }
      d.txns = d.txns.filter((t) => t.userId !== id);
      d.devices = (d.devices ?? []).filter((x) => x.userId !== id);
      d.notifications = (d.notifications ?? []).filter((x) => x.userId !== id);
      d.complaints = (d.complaints ?? []).filter((x) => x.userId !== id);
      d.files = (d.files ?? []).filter((f) => f.owner !== `user:${id}`);
      // Counter bills may carry the phone number the cashier typed in.
      for (const b of d.counterBills ?? []) if (b.customer?.replace(/\D/g, "").endsWith(u.phone)) delete b.customer;
      // WhatsApp chats hold the cart and address; they are found by phone number.
      const numbers = [u.phone, `91${u.phone}`];
      for (const [key, c] of Object.entries(d.waChats ?? {})) if (numbers.includes(key) || numbers.includes(c.chat?.phone ?? "")) delete d.waChats![key];
    });
  },
  async getDoc<T>(key: string) {
    const v = load().docs?.[key];
    return v === undefined ? null : (copy(v) as T);
  },
  async setDoc(key, value) {
    write((d) => void ((d.docs ??= {})[key] = copy(value)));
  },
  async updateDoc<T, R>(key: string, change: (current: T | null) => { value: T; result: R }) {
    return write((d) => {
      const docs = (d.docs ??= {});
      const { value, result } = change(docs[key] === undefined ? null : (copy(docs[key]) as T));
      docs[key] = copy(value);
      return result;
    });
  },
  async saveDevice(dev) {
    write((d) => {
      d.devices = [...(d.devices ?? []).filter((x) => x.token !== dev.token), dev];
    });
  },
  async removeDevice(userId, token) {
    write((d) => void (d.devices = (d.devices ?? []).filter((x) => !(x.token === token && x.userId === userId))));
  },
  async devicesOf(userId) {
    return copy((load().devices ?? []).filter((x) => x.userId === userId));
  },
  async addNotification(n) {
    write((d) => {
      d.notifications = [n, ...(d.notifications ?? [])].slice(0, 5000);
    });
  },
  async notifications(userId, limit, before = Infinity) {
    return copy((load().notifications ?? []).filter((x) => x.userId === userId && x.at < before).slice(0, limit));
  },
  async unreadCount(userId) {
    return (load().notifications ?? []).filter((x) => x.userId === userId && !x.read).length;
  },
  async addNotificationToAll(n) {
    return write((d) => {
      const list = d.users.filter((u) => !isDeleted(u)).map((u) => ({ ...n, id: newId("ntf"), userId: u.id, read: false }));
      d.notifications = [...list, ...(d.notifications ?? [])].slice(0, 5000);
      return list.length;
    });
  },
  async offerDevices() {
    return copy((load().devices ?? []).filter((x) => x.offers));
  },
  async markRead(userId, ids) {
    write((d) => {
      for (const n of d.notifications ?? []) if (n.userId === userId && (ids === "all" || ids.includes(n.id))) n.read = true;
    });
  },
  async claimChat(id, lease) {
    return write((d) => {
      const c = ((d.waChats ??= {})[id] ??= { chat: null, busyUntil: 0 });
      if (c.busyUntil >= Date.now()) return "busy" as const;
      c.busyUntil = lease;
      return { chat: copy(c.chat) };
    });
  },
  async saveChat(id, lease, chat, release) {
    write((d) => {
      const c = d.waChats?.[id];
      if (c?.busyUntil === lease) d.waChats![id] = { chat: copy(chat), busyUntil: release ? 0 : lease };
    });
  },
  async reset() {
    g.__kartJson = fresh();
    save();
  },
};
