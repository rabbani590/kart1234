// The backend's data store: one JSON document kept in memory and saved to disk after
// every change. Good enough for a demo with dummy data; swap this file for a real
// database (Postgres, Supabase, Firebase...) before launch. Every other server file
// only talks to the functions exported here.
//
// Where it is saved:
//   - KART_DATA_FILE if set
//   - on Vercel: /tmp/kart-db.json (Vercel wipes /tmp now and then, so data resets
//     to the dummy data below; each server copy also has its own /tmp)
//   - elsewhere: .data/kart-db.json in the project folder
import fs from "node:fs";
import path from "node:path";
import { products } from "@/lib/data/products";
import { seedOrders, type Order } from "@/lib/orders";
import type { Address } from "@/lib/types";

export type WalletTxn = { id: string; at: number; amount: number; note: string };

export type UserRecord = {
  id: string;
  phone: string; // 10 digits, no +91
  name?: string;
  email?: string;
  createdAt: number;
  lastLoginAt?: number;
  addresses: Address[];
  wallet: number; // Kart wallet balance in rupees
  walletTxns: WalletTxn[];
};

export type OrderRecord = Order & {
  userId: string;
  coupon?: string;
  discount?: number;
  paymentKind?: string;
  paid?: boolean;
};

type Data = {
  version: 1;
  users: UserRecord[];
  orders: OrderRecord[]; // newest first
  stock: Record<number, number>; // productId -> units on the shelf
};

// ---------- Dummy data ----------

const DEMO_ADDRESS: Address = {
  id: "addr-demo-home",
  label: "Home",
  name: "Ravi Teja",
  phone: "9876543210",
  line1: "H.No 4-12, 1st floor",
  area: "Main Road, near RTC bus stand",
  landmark: "Opp. SBI",
  city: "Vuyyuru",
  state: "Andhra Pradesh",
  pincode: "521165",
  isDefault: true,
};

// Same rough numbers every time: most items plenty, every 7th low, every 23rd sold out.
function seedStock() {
  const stock: Record<number, number> = {};
  for (const p of products) stock[p.id] = p.id % 23 === 0 ? 0 : p.id % 7 === 0 ? 4 : 40 + (p.id % 5) * 10;
  return stock;
}

function seedData(): Data {
  const t = Date.parse("2026-11-01T10:00:00+05:30");
  const ravi: UserRecord = {
    id: "usr_demo_ravi",
    phone: "9876543210",
    name: "Ravi Teja",
    email: "ravi@example.com",
    createdAt: t,
    addresses: [DEMO_ADDRESS],
    wallet: 150,
    walletTxns: [{ id: "wt_demo_1", at: t, amount: 150, note: "Welcome cashback" }],
  };
  const lakshmi: UserRecord = {
    id: "usr_demo_lakshmi",
    phone: "9123456789",
    name: "Lakshmi",
    createdAt: t,
    addresses: [
      { ...DEMO_ADDRESS, id: "addr-demo-l1", name: "Lakshmi", phone: "9123456789", line1: "Flat 202, Sai Residency", area: "Kankipadu Road", landmark: "", city: "Kankipadu", pincode: "521151" },
    ],
    wallet: 0,
    walletTxns: [],
  };
  return {
    version: 1,
    users: [ravi, lakshmi],
    orders: seedOrders.map((o) => ({ ...o, userId: ravi.id, paymentKind: /cash/i.test(o.payment) ? "cod" : "upi", paid: !/cash/i.test(o.payment) })),
    stock: seedStock(),
  };
}

// ---------- Load and save ----------

function dataFile() {
  if (process.env.KART_DATA_FILE) return process.env.KART_DATA_FILE;
  if (process.env.VERCEL) return "/tmp/kart-db.json";
  return path.join(process.cwd(), ".data", "kart-db.json");
}

// Kept on globalThis so `next dev` hot reloads don't drop the data.
const g = globalThis as unknown as { __kartDb?: Data };

function load(): Data {
  if (g.__kartDb) return g.__kartDb;
  let data: Data | null = null;
  try {
    const raw = JSON.parse(fs.readFileSync(dataFile(), "utf8"));
    if (raw?.version === 1) data = raw;
  } catch {
    // No file yet (or unreadable): start from the dummy data.
  }
  g.__kartDb = data ?? seedData();
  if (!data) save();
  return g.__kartDb;
}

function save() {
  try {
    const file = dataFile();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(g.__kartDb));
    fs.renameSync(tmp, file);
  } catch (e) {
    // Read-only disk: keep going in memory only.
    console.warn("[kart] could not save data file:", (e as Error).message);
  }
}

/** Read-only access. */
export function read<T>(fn: (d: Data) => T): T {
  return fn(load());
}

/** Change the data and save it. Runs synchronously, so two requests never interleave. */
export function write<T>(fn: (d: Data) => T): T {
  const d = load();
  const result = fn(d);
  save();
  return result;
}

/** Back to the dummy data (used by tests and POST /api/dev/reset). */
export function resetData() {
  g.__kartDb = seedData();
  save();
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
