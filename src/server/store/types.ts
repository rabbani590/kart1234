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

export type OrderRecord = Order & {
  userId: string;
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
  /** Takes the stock and saves the order in one step. Throws OutOfStock. `make` gets a free order id. */
  createOrder(items: Record<number, number>, make: (id: string) => OrderRecord): Promise<OrderRecord>;
  /**
   * Cancels in one step: `decide` throws if the order can't be cancelled, else returns the
   * changed order and the refund (credited to the wallet). Stock goes back on the shelf.
   */
  cancelOrder(userId: string, id: string, decide: (o: OrderRecord) => { order: OrderRecord; refund: number }): Promise<OrderRecord | null>;

  /** Everything back to the dummy data. */
  reset(): Promise<void>;
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function randomOrderId() {
  return "KRT" + Math.floor(100000 + Math.random() * 900000);
}
