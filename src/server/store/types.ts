// What every data store (JSON file or Supabase Postgres) must offer. The rest of the
// backend only talks to this interface, through getStore() in ../db.ts.
import type { Order } from "@/lib/orders";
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
};

// Order status as the store team sets it (same names as the web admin panel).
export const STORE_STATUSES = ["new", "accepted", "picking", "packed", "out", "delivered", "cancelled"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];
export type StatusEntry = { status: StoreStatus; at: number; by?: string };

export type OrderRecord = Order & {
  userId: string;
  storeStatus?: StoreStatus; // missing on old/sample orders: they follow the demo timer
  statusHistory?: StatusEntry[];
  coupon?: string;
  discount?: number;
  paymentKind?: string;
  paid?: boolean;
};

export type StockShort = { productId: number; wanted: number; available: number };

export class OutOfStock extends Error {
  constructor(public items: StockShort[]) {
    super("out of stock");
  }
}

export type Device = { token: string; userId: string; platform: "ios" | "android" | "web"; updatedAt: number };
export type AppNotification = { id: string; userId: string; at: number; title: string; body: string; orderId?: string; read: boolean };

/** What a change to one order decided: the new order, money back to the wallet, stock back on the shelf. */
export type OrderChange = { order: OrderRecord; refund?: number; restock?: boolean };

export interface Store {
  readonly kind: "json" | "postgres";
  counts(): Promise<{ users: number; orders: number }>;

  findUser(id: string): Promise<UserRecord | null>;
  /** Finds the account for this phone or creates it, and stamps the login time. */
  loginPhone(phone: string): Promise<{ user: UserRecord; isNew: boolean }>;
  updateUser(id: string, patch: { name?: string | null; email?: string | null }): Promise<UserRecord>;
  /** Read-change-save of a user's addresses, safe against two requests at once. */
  changeAddresses<T>(userId: string, fn: (list: Address[]) => { list: Address[]; result: T }): Promise<T>;
  wallet(userId: string): Promise<{ balance: number; transactions: WalletTxn[] }>;

  /** Units on the shelf; every product when ids is left out. */
  stock(ids?: number[]): Promise<Record<number, number>>;

  ordersSince(ms: number): Promise<OrderRecord[]>;
  listOrders(userId: string, limit: number): Promise<OrderRecord[]>;
  getOrder(userId: string, id: string): Promise<OrderRecord | null>;
  /** Store team: any customer's order. */
  findOrder(id: string): Promise<OrderRecord | null>;
  /** Takes the stock and saves the order in one step. Throws OutOfStock. `make` gets a free order id. */
  createOrder(items: Record<number, number>, make: (id: string) => OrderRecord): Promise<OrderRecord>;
  /**
   * Changes one order in one step (status, cancel). `decide` throws to refuse. Pass userId
   * to limit it to that customer's orders, or null for the store team.
   */
  changeOrder(id: string, userId: string | null, decide: (o: OrderRecord) => OrderChange): Promise<OrderRecord | null>;
  /** Store team: every customer's orders, newest first. */
  allOrders(q: { limit: number; offset: number; status?: StoreStatus | "open"; since?: number }): Promise<{ orders: OrderRecord[]; total: number }>;
  setStock(productId: number, qty: number): Promise<void>;

  listUsers(q: { search?: string; limit: number; offset: number }): Promise<{ users: UserRecord[]; total: number }>;
  findUserByPhone(phone: string): Promise<UserRecord | null>;
  /** Deletes the account, its orders, wallet history, devices and notifications. */
  deleteUser(id: string): Promise<void>;

  /** Small shared documents: store settings, catalogue changes. */
  getDoc<T>(key: string): Promise<T | null>;
  setDoc<T>(key: string, value: T): Promise<void>;

  saveDevice(d: Device): Promise<void>;
  removeDevice(userId: string, token: string): Promise<void>;
  devicesOf(userId: string): Promise<Device[]>;
  addNotification(n: AppNotification): Promise<void>;
  notifications(userId: string, limit: number): Promise<AppNotification[]>;
  markRead(userId: string, ids: string[] | "all"): Promise<void>;

  /** Everything back to the dummy data. */
  reset(): Promise<void>;
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function randomOrderId() {
  return "KRT" + Math.floor(100000 + Math.random() * 900000);
}

/** Where an order stands for the store. Old sample orders with no status count as delivered. */
export function statusOf(o: OrderRecord): StoreStatus {
  if (o.cancelledAt) return "cancelled";
  return o.storeStatus ?? "delivered";
}

export const isOpen = (s: StoreStatus) => s !== "delivered" && s !== "cancelled";
