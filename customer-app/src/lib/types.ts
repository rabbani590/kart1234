// Shapes of the Pakkinti Basket API (see /api/openapi.json on the website). Money is whole rupees, times are ms.
/** A size ("Half") or an add-on ("Raita") of a local shop's item. */
export type ItemOption = { id: number; name: string; price: number; veg?: boolean; off?: boolean; nutrition?: Nutrition | null };
/** Food facts as the shop typed them; missing or null: not known. */
export type Nutrition = { per: "100g" | "100ml" | "pack" | "serving" | "piece"; kcal?: number; protein?: number; carbs?: number; sugar?: number; addedSugar?: number; fibre?: number; fat?: number; sodium?: number };
export type FoodFacts = { diet?: "vegan" | "veg" | "egg" | "nonveg"; jain?: boolean; peanuts?: "contains" | "may" | "none" };
export type Product = {
  id: number;
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  unit: string;
  price: number;
  mrp: number;
  icon: string;
  description: string;
  tags?: string[];
  group: string;
  rating: number;
  ratingCount: number;
  stock: number;
  inStock: boolean;
  discount: number;
  photo?: string; // photo id of a local shop's item
  veg?: boolean; // food from a local shop
  sizes?: ItemOption[];
  tiffin?: string[]; // meals it can be ordered for every day
  addons?: ItemOption[];
  nutrition?: Nutrition | null;
  food?: FoodFacts | null;
  recipe?: string; // the recipe kit to cook the same dish at home
};
/** A recipe's dish ready-made, from a restaurant (GET /api/recipes/{slug}/dishes). */
export type Dish = { id: number; name: string; icon: string; photo?: string; veg?: boolean; price: number; from: boolean; shop: { id: string; name: string; open: boolean; etaMinutes: number } };

export type Category = { slug: string; name: string; icon: string; subcategories: string[]; productCount: number };

export type User = { id: string; phone: string; name: string | null; email: string | null; wallet: number; createdAt: number };

export type AddressLabel = "Home" | "Work" | "Parents" | "Other";
export type Address = {
  id: string;
  label: AddressLabel;
  name: string;
  phone: string;
  line1: string;
  area: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault?: boolean;
  spot?: GeoPoint | null; // the house on the map, when it was marked
};

export type GeoPoint = { lat: number; lng: number };

export type Area = { id: string; name: string; city: string; pincode: string; etaMinutes: number; lat?: number; lng?: number; villages: string[]; paused: boolean };

export type AppConfig = {
  update: { required: boolean; available: boolean; storeUrl: string | null };
  maintenance: { on: boolean; message: string | null };
  store: { open: boolean; opensAt: string; closesAt: string; phone: string; whatsapp: string };
  delivery: { fee: number; freeAbove: number; platformFee?: number };
  payments: { methods: { kind: PaymentKind; label: string; hint: string }[]; codLimit: number; online?: boolean }; // online: real payment works (lib/pay.ts)
  login: { otpLength: number; resendIn: number; google?: boolean; email?: boolean; password?: boolean }; // which logins are on besides a code by SMS
  serviceAreas: Area[];
  promotions?: {
    featured: { title: string; titleTe: string | null; productIds: number[] }; // the admin's pick, in order
    referral: { referrerReward: number; friendReward: number; minOrder: number } | null; // null while the invite offer is off
  };
  boxes?: PublicBoxes; // ready boxes and Kids corner, made by the admin
  links: { privacy: string; terms: string; refunds: string; help: string };
};

export type PaymentKind = "online" | "upi" | "card" | "netbanking" | "wallet" | "kart_wallet" | "cod" | "khata";

export type Coupon = { code: string; title: string; description: string; minOrder: number; used?: boolean };
export type Fee = { key: string; label: string; amount: number };

/** Where an order can be collected. */
export type PickupPlace = { name: string; address: string; phone: string; lat?: number; lng?: number };

export type Quote = {
  pickup?: PickupPlace | null; // null: this order can't be collected
  count: number;
  subtotal: number;
  mrpTotal: number;
  saved: number;
  delivery: number;
  handling: number;
  fees: Fee[];
  coupon: string | null;
  discount: number;
  groupPrice?: boolean; // the discount is the group price of the customer's gym, and `coupon` its code
  tip: number;
  total: number;
  toFreeDelivery: number;
  areaId: string;
  store: { open: boolean; opensAt: string; closesAt: string; zonePaused?: boolean; id?: string; name?: string; local?: boolean; delivers?: boolean };
};

/** Ordered with neighbours. `homes` is there once it closed; 1 means nobody else joined. */
export type OrderTogether = { code: string; closesAt: number; homes?: number; back?: number };
/** GET /api/together/{code}: the shared order, without names or bills of the others. */
export type TogetherGroup = {
  code: string; link: string; areaId: string; areaName: string; startedBy: string | null; mine: boolean; myOrderId: string | null;
  closesAt: number; open: boolean; homes: number; maxHomes: number; minItems: number; deliveryFee: number; deliveryNow: number; deliveryNext: number;
};

export type OrderLine = { productId: number; slug: string; name: string; icon: string; unit: string; price: number; mrp: number; qty: number };

export type IssueKind = "missing" | "damaged" | "wrong" | "expired";
export type Issue = { id: string; productId: number; qty: number; kind: IssueKind; at: number; refund: number; status: "refunded" | "review" | "declined"; photos?: string[] };

export type PackLine = {
  picked: number;
  missing?: number;
  sub?: { productId: number; name: string; icon: string; unit: string; qty: number; price?: number; status?: "pending" | "approved" | "rejected"; askedAt?: number };
};

export type Order = {
  id: string;
  placedAt: number;
  status: "placed" | "packed" | "ready" | "out" | "delivered" | "cancelled";
  statusHistory?: { status: string; at: number }[];
  progress: { step: number; delivered: boolean; cancelled: boolean; secondsLeft: number };
  canCancel: boolean;
  lines: OrderLine[];
  subtotal: number;
  saved: number;
  delivery: number;
  handling: number;
  fees?: Fee[];
  coupon?: string;
  discount?: number;
  tip?: number;
  total: number;
  address: string;
  pickup?: PickupPlace; // the customer collects it: "ready" instead of "out", and no rider
  areaId?: string;
  shop?: { id: string; name: string; kind: string; icon: string; phone: string; address: string } | null; // the local shop it was bought from
  lunch?: { code: string; people: { name: string; items: { productId: number; name: string; unit: string; qty: number }[]; pay: number }[] }; // office group lunch: whose dish is whose
  repeat?: { id: string; date: string }; // came from a daily delivery
  slot?: { date: string; window: string }; // the delivery time picked at checkout; none means now
  note?: string; // for the rider
  together?: OrderTogether;
  payment: string;
  paymentKind?: PaymentKind;
  paid?: boolean;
  packRefund?: number;
  riderAssigned?: boolean;
  deliveryCode?: string;
  rider: { name: string; phone: string; rating: number; vehicle: string };
  forOther?: { name: string; phone: string; hidePrices: boolean };
  orderedBy?: { id: string; name: string };
  cancel?: { reason: string; by: "customer" | "store"; refund: number; refundTo?: "wallet" | "source" | "none" }; // source: the bank account it was paid from
  bankRefunds?: { id: string; amount: number; at: number; status: "waiting" | "sent" | "done" | "wallet" }[]; // paid online; wallet: the bank refused it
  issues?: Issue[];
  review?: "open" | "done"; // a delivered order: not rated yet, or rated (it can be changed)
  fulfilment?: { deliveredAt?: number; lines: Record<string, PackLine> };
};

export type Wallet = {
  balance: number;
  transactions: { id: string; at: number; amount: number; note: string }[];
  shared: { family: string; owner: string } | null;
};

export type Khata = {
  status: "none" | "pending" | "approved" | "paused";
  limit: number;
  due: number;
  overdue: number;
  available: number;
  dueBy: number;
  purchases: { id: string; placedAt: number; total: number }[];
  payments: { id: string; amount: number; at: number; method: string }[];
  deliveredOrders: number;
  trustedAt: number;
};

export type Notification = { id: string; kind: "order" | "offer" | "help" | "wallet" | "reminder"; at: number; title: string; body: string; orderId: string | null; complaintId?: string | null; read: boolean };

export type Kit = {
  slug: string;
  name: string;
  icon: string;
  collection: string;
  veg: boolean;
  minutes: number;
  serves: number;
  desc: string;
  lines: { group: string; qty: number; fixed?: boolean; optional?: boolean }[];
  steps: string[];
  tip?: string;
  pair?: string[];
  video: { id: string; channel: string } | null;
};

/** A few products sold together. It costs what its products cost today, and adding it puts them in the cart. */
export type ReadyBox = { id: string; name: string; nameTe: string | null; icon: string; items: { id: number; qty: number }[] };
export type BoxKind = "kids" | "gym" | "diet" | "ration";
export type PublicBoxes = Record<BoxKind, ReadyBox[]> & { kidsLists: { snacks: number[]; stationery: number[] } }; // lists: product ids in order

/** Office group lunch (/api/lunch). Only the starter gets everyone's picks, the bill and the order's number. */
export type Lunch = {
  code: string;
  link: string;
  shop: { id: string; name: string; icon: string };
  areaId: string;
  startedBy: string | null;
  mine: boolean;
  closesAt: number;
  status: "open" | "closed" | "ordered" | "cancelled"; // closed: the time is over, the starter can still order
  people: number;
  picks: { id: string; name: string; me: boolean; lines: { productId: number; name: string; unit: string; icon: string; price: number; qty: number; gone?: true }[]; subtotal: number }[];
  myName: string | null;
  bill: { subtotal: number; delivery: number; fees: Fee[]; total: number } | null;
  problem: string | null;
  order: { id: string | null; status: string; pay: number | null; total: number | null } | null;
};
