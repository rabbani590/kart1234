// Store kept in one JSON file. Used when no database is set (local development, or
// before Supabase is connected). On Vercel the file lives in /tmp, which is wiped now
// and then and is separate for each server copy, so data there is not reliable.
import fs from "node:fs";
import path from "node:path";
import { seedData } from "./seed";
import { newId, OutOfStock, randomOrderId, type OrderRecord, type Store, type UserRecord, type WalletTxn } from "./types";

type Data = {
  version: 2;
  users: UserRecord[];
  orders: OrderRecord[]; // newest first
  txns: (WalletTxn & { userId: string })[]; // newest first
  stock: Record<number, number>;
};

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
    console.warn("[kart] could not save data file:", (e as Error).message);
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
  async counts() {
    const d = load();
    return { users: d.users.length, orders: d.orders.length };
  },
  async findUser(id) {
    const u = load().users.find((x) => x.id === id);
    return u ? copy(u) : null;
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
  async stock(ids) {
    const s = load().stock;
    if (!ids) return { ...s };
    return Object.fromEntries(ids.map((id) => [id, s[id] ?? 0]));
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
  async createOrder(items, make) {
    return write((d) => {
      const short = Object.entries(items)
        .map(([id, qty]) => ({ productId: Number(id), wanted: qty, available: d.stock[Number(id)] ?? 0 }))
        .filter((x) => x.available < x.wanted);
      if (short.length) throw new OutOfStock(short);
      for (const [id, qty] of Object.entries(items)) d.stock[Number(id)] -= qty;
      const taken = new Set(d.orders.map((o) => o.id));
      let id: string;
      do id = randomOrderId();
      while (taken.has(id));
      const order = make(id);
      d.orders.unshift(order);
      return copy(order);
    });
  },
  async cancelOrder(userId, id, decide) {
    return write((d) => {
      const i = d.orders.findIndex((x) => x.id === id && x.userId === userId);
      if (i < 0) return null;
      const { order, refund } = decide(copy(d.orders[i]));
      d.orders[i] = order;
      for (const l of order.lines) d.stock[l.productId] = (d.stock[l.productId] ?? 0) + l.qty;
      if (refund) {
        user(d, userId).wallet += refund;
        d.txns.unshift({ id: newId("wt"), userId, at: order.cancelledAt ?? Date.now(), amount: refund, note: `Refund for cancelled order #${order.id}` });
      }
      return copy(order);
    });
  },
  async reset() {
    g.__kartJson = fresh();
    save();
  },
};
