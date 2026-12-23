import type { Slot } from "../format";

export type Status = "new" | "accepted" | "picking" | "packed" | "out" | "delivered" | "cancelled";
export type Line = { productId: number; name: string; icon: string; unit: string; price: number; qty: number; size?: string; extras?: string[] };
export type Order = {
  id: string;
  userId?: string;
  placedAt: number;
  storeStatus: Status;
  lines: Line[];
  subtotal: number;
  delivery: number;
  handling: number;
  fees?: { key: string; label: string; amount: number }[];
  tip?: number;
  discount?: number;
  total: number;
  packRefund?: number;
  address: string;
  pickup?: { name: string; address: string }; // the customer collects it: no rider
  payment: string;
  paid?: boolean;
  via?: string;
  riderAssigned: boolean;
  rider: { name: string; phone: string };
  dispatch?: { riderId: string; pickedAt?: number; arrivedAt?: number; failed?: { reason: string }; noCodeReason?: string; collected?: { method: string; amount: number } };
  together?: { code: string; closesAt: number; homes?: number }; // ordered with neighbours; no homes yet = they can still join
  slot?: Slot; // the delivery time the customer picked; none = as soon as possible
  note?: string; // "Leave at the gate"
  lunch?: { people: { name: string; items: { productId: number; name: string; unit: string; qty: number }[]; pay: number }[] }; // office group lunch
  forOther?: { name: string; phone: string; hidePrices: boolean };
  cancel?: { reason: string; by: string; refund: number };
  statusHistory?: { status: Status; at: number; by?: string }[];
};
// closedBy "owner": this store only. "admin": every store.
export type StoreNow = { open: boolean; closedBy: "owner" | "admin" | "hours" | null; opensAt: string; closesAt: string };
export type Home = {
  store: StoreNow;
  today: { orders: number; revenue: number; cancelled: number; averageOrder: number };
  openOrders: { total: number; latest: Order[] };
  lowStock: { total: number; items: { productId: number; name: string; unit: string; stock: number }[] };
  waiting: { newOrders: number; refundRequests: number; khataRequests: number };
};
// The last three are for a branch: own = only this store sells it, hidden = this store doesn't sell it,
// shared = every store's price, when this one has its own.
export type Product = { id: number; name: string; brand: string; category: string; unit: string; price: number; mrp: number; icon: string; stock: number; own?: boolean; hidden?: boolean; shared?: { price: number; mrp: number } };
/** A size ("Half") or an add-on ("Raita") of a shop's item. off = sold out. */
/** Same fields as src/lib/nutrition.ts on the website. The form asks for calories and protein; the rest is kept as it was. */
export type Nutrition = { per: "100g" | "100ml" | "pack" | "serving" | "piece"; kcal?: number; protein?: number };
export type FoodFacts = { diet?: string; jain?: boolean; peanuts?: "contains" | "may" | "none" };
export type ItemOption = { id: number; name: string; price: number; veg?: boolean; off?: boolean; nutrition?: Nutrition | null };
export type Category = { slug: string; name: string; icon: string; subcategories: string[] };
export type Group = "new" | "regular" | "quiet" | "khata";
export type Customer = { id: string; name: string | null; phone: string; orders: number; spent: number; lastOrderAt: number | null; khataDue: number; groups: Group[]; note: string | null };
export type Khata = {
  userId: string;
  status: "none" | "pending" | "approved" | "paused";
  name: string;
  phone: string;
  limit: number;
  due: number;
  overdue: number;
  available: number;
  purchases: { id: string; placedAt: number; total: number }[];
  payments: { id: string; at: number; amount: number; method: string }[];
};
export type CustomerPage = {
  customer: { id: string; name: string | null; phone: string; email: string | null; wallet: number; createdAt: number; addresses: { id: string; label: string; line1: string; area: string; landmark?: string; city: string; pincode: string }[] };
  stats: { orders: number; cancelled: number; spent: number; averageOrder: number; firstOrderAt: number | null; lastOrderAt: number | null };
  groups: Group[];
  buysMost: { productId: number; name: string; icon: string; unit: string; qty: number; orders: number }[];
  khata: Khata | null;
  note: { text: string; at: number } | null;
  orders: Order[];
};
type Pay = { deliveries: number; pay: number; tips: number; total: number };
export type Rider = { id: string; name: string; phone: string; vehicle: string; online: boolean; active: boolean; openOrders: string[]; cashInHand: number; today: Pay; week: Pay };
export type Refund = { orderId: string; userId: string; item: string; payment: string; issue: { id: string; qty: number; kind: string; note?: string; at: number; refund: number; photos?: string[] } };
export type Settings = { openHour: number; closeHour: number; forceClosed: boolean; surgeOn: boolean; surgeFee: number; surgeReason: string; zones: Record<string, { paused: boolean; fee: number }> };
export type Sales = {
  orders: number;
  cancelled: number;
  sales: number;
  refunds: number;
  net: number;
  averageOrder: number;
  cashToCollect: number;
  byDay: { date: string; orders: number; sales: number }[];
  byPayment: { kind: string; orders: number; sales: number }[];
  topProducts: { productId: number; name: string; unit: string; qty: number; sales: number }[];
};
// A local shop's own item. subcategory is the section it is listed under ("Biryani").
// counted false = the owner only switches it between available and sold out.
export type ShopItem = Product & { subcategory: string; counted: boolean; available: boolean; description?: string; photo?: string; veg?: boolean; rx?: boolean; pending?: boolean; sizes?: ItemOption[]; addons?: ItemOption[]; nutrition?: Nutrition | null; food?: FoodFacts | null; tiffin?: ("lunch" | "dinner")[] };
export type ShopItems = { items: ShopItem[]; total: number; sections: string[]; kind: { id: string; name: string; icon: string; sections: string[] } };
export type ReadyItem = { name: string; unit: string; icon: string };
export type ShopDetails = {
  id: string;
  name: string;
  kind: string;
  address: string;
  phone: string;
  licence: string;
  licenceName: string | null;
  legalName: string;
  gstin: string;
  pharmacist: string;
  logo: string; // photo ids, blank when there is none
  photo: string;
  about: string;
  lat: number | null; // null = nobody has set the map point, so riders are sent to the middle of the area
  lng: number | null;
  checked: boolean; // the admin has checked the licence
  openHour: number;
  closeHour: number;
  prepMinutes: number;
  problems: string[]; // why customers can't see the shop yet
};

export type PayTo = { upi?: string; holder?: string; account?: string; ifsc?: string };
/** A local shop's account with Pakkinti Basket. `due` below 0: the shop has to pay. */
export type ShopMoney = {
  payTo: PayTo | null;
  orders: number;
  earned: number;
  held: number;
  paid: number;
  due: number;
  recent: { id: string; at: number; bill: number; refunds: number; payment: string; share: number; held: number }[];
  payments: { id: string; at: number; amount: number; direction: "to_shop" | "from_shop"; method: "cash" | "upi" | "bank"; note: string }[];
};

/** One of the coming days, as a store sees it (GET /api/owner/coming). Riders get no customers. */
export type ComingDay = {
  date: string;
  off: boolean; // the store doesn't deliver on this day
  made: boolean; // the evening before has passed: the orders are being made or are there
  windows: {
    window: string;
    deliveries: number;
    items: { productId: number; name: string; unit: string; icon: string; qty: number; stock: number | null }[]; // stock null: not counted
    areas: { name: string; deliveries: number }[];
    customers?: { name: string; phone: string; area: string; items: string; orderId: string | null }[];
  }[];
};
