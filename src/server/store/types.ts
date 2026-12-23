// What every data store (JSON file or Supabase Postgres) must offer. The rest of the
// backend only talks to this interface, through getStore() in ../db.ts.
import type { Order } from "@/lib/orders";
import type { Address, GeoPoint } from "@/lib/types";
import type { AccountsStore, KhataState, OrderCharge } from "./accounts-types";
import type { PaymentsStore } from "./payments";
import type { ReviewsStore } from "./reviews-types";
import type { ComplaintsStore } from "./complaints-types";
import type { OpsStore } from "./ops-types";
import type { PartnersStore } from "./partners-types";
import type { RidersStore } from "./rider-types";
import type { TriesStore } from "./tries-types";
import type { IdentitiesStore } from "./identities";
import type { RunningLowStore } from "./running-low";
import type { RepeatsStore } from "./repeats";

export type WalletTxn = { id: string; at: number; amount: number; note: string };

export type UserRecord = {
  id: string;
  phone: string; // 10 digits, no +91
  name?: string;
  email?: string;
  createdAt: number;
  lastLoginAt?: number;
  loginsFrom?: number; // logins from before this moment are over (the password was replaced)
  addresses: Address[];
  wallet: number; // Pakkinti wallet balance in rupees
};

// Order status as the store team sets it (same names as the web admin panel).
export const STORE_STATUSES = ["new", "accepted", "picking", "packed", "out", "delivered", "cancelled"] as const;
export type StoreStatus = (typeof STORE_STATUSES)[number];
export type StatusEntry = { status: StoreStatus; at: number; by?: string };

export type OrderRecord = Order & {
  userId: string;
  storeStatus?: StoreStatus; // missing on old/sample orders: they follow the demo timer
  packRefund?: number; // refunded at packing for missing or declined items (set once)
  statusHistory?: StatusEntry[];
  coupon?: string;
  discount?: number;
  via?: "whatsapp"; // where it was ordered, when not the app or website
  paymentKind?: string;
  paid?: boolean;
  paymentId?: string; // the online payment it was paid with (PaymentRecord)
  refundDue?: number; // when to look at its bankRefunds next (bank-refunds.ts); left out once all are settled
  storeId?: string; // which shop serves it (MAIN_STORE when left out)
  fleet?: string; // local shop orders: the store whose riders deliver it (the branch serving the area)
  walletUserId?: string; // whose Pakkinti wallet refunds go to, when that isn't the customer (family owner)
  contact?: { name: string; phone: string }; // who the rider calls
  passedBy?: string[]; // riders who turned this order down
};

export type StockShort = { productId: number; wanted: number; available: number };

/** The first shop: its stock is kart_stock, and orders without a storeId are its. */
export const MAIN_STORE = "main";
export const storeIdOf = (o: { storeId?: string }) => o.storeId || MAIN_STORE;

export class OutOfStock extends Error {
  constructor(public items: StockShort[]) {
    super("out of stock");
  }
}

export type Lang = "en" | "te";
export type Device = {
  token: string; // Firebase registration token or installation ID (FID)
  userId: string;
  platform: "ios" | "android" | "web";
  lang: Lang; // language for push messages
  offers: boolean; // customer agreed to offer pushes (order updates are always sent)
  appVersion?: string;
  updatedAt: number;
};
export type AppNotification = {
  id: string;
  userId: string;
  at: number;
  kind: "order" | "offer" | "help" | "wallet" | "reminder"; // help: an answer to a complaint; wallet: a referral reward; reminder: running low
  title: string;
  body: string;
  titleTe?: string; // Telugu
  bodyTe?: string;
  orderId?: string;
  complaintId?: string;
  read: boolean;
};

/** One customer's WhatsApp ordering chat (src/server/whatsapp). */
export type WaChat = {
  lang: "en" | "te";
  cart: Record<number, number>;
  cartAt: number;
  step?: "address"; // the next message is (part of) a delivery address
  draft?: { line?: string; areaId?: string; pincode?: string; map?: string; spot?: GeoPoint }; // address being collected
  address?: { text: string; pincode: string; areaId: string; line?: string; spot?: GeoPoint }; // line is set when it isn't saved to the account yet
  bill?: { key: string; total: number }; // the bill last shown; its buttons carry the key
  placed?: { key: string; orderId: string }; // so a second tap on the same bill doesn't order twice
  phone?: string; // for customers whose WhatsApp hides the number, once they share it
  seen: string[]; // recent message ids: Meta sends some webhooks twice
  hits: number[]; // recent message times, for the hourly limit
};

/**
 * What a change to one order decided: the new order, money back, stock back on the shelf.
 * Refunds go to the Pakkinti wallet, or come off the khata when refundTo is "khata".
 */
export type OrderChange = { order: OrderRecord; refund?: number; refundTo?: "wallet" | "khata"; refundNote?: string; restock?: boolean };

// Walk-in sale billed at the store counter.
export type CounterBillLine = { productId: number; name: string; icon: string; unit: string; price: number; mrp: number; qty: number };
export type CounterBill = {
  id: string; // B-0001
  at: number;
  lines: CounterBillLine[];
  subtotal: number;
  discount: number;
  total: number;
  saved: number;
  payment: "Cash" | "UPI" | "Card";
  customer?: string;
  cashier: string;
};

export interface Store extends AccountsStore, RidersStore, PaymentsStore, PartnersStore, ReviewsStore, OpsStore, ComplaintsStore, TriesStore, IdentitiesStore, RepeatsStore, RunningLowStore {
  readonly kind: "json" | "postgres";
  counts(): Promise<{ users: number; orders: number }>;

  findUser(id: string): Promise<UserRecord | null>;
  /** Finds the account for this phone or creates it, and stamps the login time. */
  loginPhone(phone: string): Promise<{ user: UserRecord; isNew: boolean }>;
  updateUser(id: string, patch: { name?: string | null; email?: string | null }): Promise<UserRecord>;
  /** Read-change-save of a user's addresses, safe against two requests at once. */
  changeAddresses<T>(userId: string, fn: (list: Address[]) => { list: Address[]; result: T }): Promise<T>;
  wallet(userId: string): Promise<{ balance: number; transactions: WalletTxn[] }>;

  /** Units on one shop's shelf (the main shop when storeId is left out); every product when ids is left out. */
  stock(ids?: number[], storeId?: string): Promise<Record<number, number>>;

  ordersSince(ms: number): Promise<OrderRecord[]>;
  /** When the newest orders came in that were not cancelled; much lighter than the orders themselves. Repeating deliveries are left out: they are made many at a time and say nothing about how busy it is. */
  recentOrderTimes(since: number, limit: number): Promise<number[]>;
  listOrders(userId: string, limit: number): Promise<OrderRecord[]>;
  getOrder(userId: string, id: string): Promise<OrderRecord | null>;
  /** Store team: any customer's order. */
  findOrder(id: string): Promise<OrderRecord | null>;
  /** Takes the stock and saves the order in one step. Throws OutOfStock. `make` gets a free order id.
   * `charge` also checks the wallet, khata and family limit, and takes the wallet money. */
  createOrder(items: Record<number, number>, make: (id: string) => OrderRecord, charge?: OrderCharge, storeId?: string): Promise<OrderRecord>;
  /**
   * Changes one order in one step (status, cancel). `decide` throws to refuse. Pass userId
   * to limit it to that customer's orders, or null for the store team.
   */
  changeOrder(id: string, userId: string | null, decide: (o: OrderRecord) => OrderChange): Promise<OrderRecord | null>;
  /** Store team: every customer's orders, newest first. */
  allOrders(q: { limit: number; offset: number; status?: StoreStatus | "open"; since?: number; storeId?: string }): Promise<{ orders: OrderRecord[]; total: number }>;
  /** Every delivered order of one shop, for working out its money: without the items, address and names. */
  deliveredOf(storeId: string): Promise<OrderRecord[]>;
  setStock(productId: number, qty: number, storeId?: string): Promise<void>;
  /** Adds units (or removes, when negative) in one step; never goes below 0. */
  addStock(productId: number, units: number, storeId?: string): Promise<void>;
  /** Saves a counter bill and takes its units off the shelf (never below 0). `make` gets the next bill number. */
  createCounterBill(make: (id: string) => CounterBill): Promise<CounterBill>;
  /** How often each coupon was used and what it gave away. Cancelled orders don't count. */
  couponUses(): Promise<Record<string, { uses: number; discount: number }>>;
  counterBills(q: { since?: number; until?: number; limit: number }): Promise<CounterBill[]>;

  listUsers(q: { search?: string; limit: number; offset: number }): Promise<{ users: UserRecord[]; total: number }>;
  findUserByPhone(phone: string): Promise<UserRecord | null>;
  /**
   * Deletes a customer's personal data in one step: profile, addresses, wallet, devices and
   * notifications. The store's sales records stay, with the customer's details removed, so an
   * empty row is kept for them to point to ("on delete cascade" does not run: remove new kinds
   * of customer data here too). `check` gets the customer's orders and khata and throws to refuse.
   * The same phone number can sign up again as a new customer.
   */
  deleteUser(id: string, check?: (u: UserRecord, orders: OrderRecord[], khata: KhataState) => void): Promise<void>;

  /** Small shared documents: store settings, catalogue changes. */
  getDoc<T>(key: string): Promise<T | null>;
  setDoc<T>(key: string, value: T): Promise<void>;
  /** Read-change-save of one document, safe against two requests at once. `change` edits or returns the new value; if it throws, nothing is saved. */
  updateDoc<T, R>(key: string, change: (current: T | null) => { value: T; result: R }): Promise<R>;

  saveDevice(d: Device): Promise<void>;
  removeDevice(userId: string, token: string): Promise<void>;
  devicesOf(userId: string): Promise<Device[]>;
  addNotification(n: AppNotification): Promise<void>;
  /** Newest first; `before` (a time) gets the next page. */
  notifications(userId: string, limit: number, before?: number): Promise<AppNotification[]>;
  unreadCount(userId: string): Promise<number>;
  /** Puts one message in every customer's inbox. Returns how many customers got it. */
  addNotificationToAll(n: Omit<AppNotification, "id" | "userId" | "read">): Promise<number>;
  /** Phones of customers who agreed to offer pushes. */
  offerDevices(): Promise<Device[]>;
  markRead(userId: string, ids: string[] | "all"): Promise<void>;

  /**
   * Takes a WhatsApp chat for one server copy until `lease` (epoch ms), so two quick messages
   * from a customer are handled one after the other. "busy" while another copy has it.
   */
  claimChat(id: string, lease: number): Promise<{ chat: WaChat | null } | "busy">;
  /** Saves the chat if this lease still holds it, and lets go of it when `release` is set. */
  saveChat(id: string, lease: number, chat: WaChat, release: boolean): Promise<void>;

  /** Everything back to the dummy data (on the live site: to an empty shop). */
  reset(): Promise<void>;
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function randomOrderId() {
  return "PB" + Math.floor(100000 + Math.random() * 900000);
}

/** Where an order stands for the store. Old sample orders with no status count as delivered. */
export function statusOf(o: OrderRecord): StoreStatus {
  if (o.cancelledAt) return "cancelled";
  return o.storeStatus ?? "delivered";
}

export const isOpen = (s: StoreStatus) => s !== "delivered" && s !== "cancelled";

// Deleted accounts: the row stays (sales records point to it) but holds no personal data.
export const deletedPhone = (id: string) => `deleted:${id}`;
export const isDeleted = (u: { phone: string }) => u.phone.startsWith("deleted:");

/** An order with everything that identifies the customer taken out. */
export function scrubOrder(o: OrderRecord): OrderRecord {
  const x: OrderRecord = { ...o, address: "Deleted customer" };
  delete x.forOther;
  delete x.orderedBy;
  delete x.contact;
  delete x.note;
  delete x.spot;
  if (x.issues) x.issues = x.issues.map((i) => ({ ...i, note: undefined, photos: undefined }));
  return x;
}
