// The API described in OpenAPI 3.0, served at GET /api/openapi.json. App developers can
// open it in Swagger or Postman, or generate Swift and Kotlin code from it.
// Adding a route? Add it here too: `npm run test:openapi` lists what is missing.
import { SITE_URL } from "@/lib/site";
import { COMPLAINT_TOPICS } from "@/lib/complaints";
import { RELATIONS } from "@/lib/family";
import { CUSTOMER_GROUPS, CUSTOMER_SORTS, QUIET_DAYS, REGULAR_ORDERS } from "./owner-crm";
import { PAPERS, VEHICLES } from "@/lib/partners";
import { DIETS, NUTRIENTS, PEANUTS, PER } from "@/lib/nutrition";
import { SHOP_KINDS } from "@/lib/shops";
import { OWNER_PRODUCT_FIELDS, OWNER_SETTINGS } from "./owner-powers";
import { CHANGE_KINDS } from "./store/ops-types";
import { REVIEW_KINDS } from "./store/reviews-types";
import { STORE_STATUSES } from "./store/types";

type Schema = Record<string, unknown>;

// ---------- Short forms ----------

const S: Schema = { type: "string" };
const I: Schema = { type: "integer" };
const N: Schema = { type: "number" };
const B: Schema = { type: "boolean" };
const MS: Schema = { type: "integer", format: "int64", description: "Time in milliseconds since 1970" };
const RS: Schema = { type: "integer", description: "Rupees" };
const orNull = (s: Schema): Schema => ({ ...s, nullable: true });
const d = (s: Schema, description: string): Schema => ({ ...s, description });
const list = (items: Schema): Schema => ({ type: "array", items });
const oneOf = (...values: readonly string[]): Schema => ({ type: "string", enum: values });
const map = (values: Schema): Schema => ({ type: "object", additionalProperties: values });
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });

/** Object schema. A key ending in "?" is optional. */
function obj(props: Record<string, Schema>): Schema {
  const required = Object.keys(props).filter((k) => !k.endsWith("?"));
  return {
    type: "object",
    ...(required.length ? { required } : {}),
    properties: Object.fromEntries(Object.entries(props).map(([k, v]) => [k.replace(/\?$/, ""), v])),
  };
}

const PROBLEM = obj({ id: S, source: oneOf("server", "browser"), place: S, message: S, firstAt: MS, lastAt: MS, count: I, "solvedAt?": MS });
const BACKUP = obj({ possible: B, on: B, late: B, last: orNull(obj({ at: MS, bytes: I, rows: I })), photosAt: orNull(MS) });

const DAY_BILL = obj({ subtotal: RS, delivery: RS, fees: list(obj({ label: S, amount: RS })), total: RS });
const REPEAT_BODY = obj({
  items: d(map(I), "Product id to quantity, like a cart. All from Pakkinti Basket, or all tiffin dishes of one restaurant"),
  window: d(S, "One of windows or meals from /api/repeats/options"),
  "weekdays?": d(list(I), "0 = Sunday. Left out: every day"),
  "from?": d(S, "2026-12-24. Left out: the first possible day"),
  "until?": d(orNull(S), "The last day. Left out: until it is stopped"),
  "addressId?": d(S, "A saved address, or send address"),
  "address?": d({ type: "object" }, "The same fields as POST /api/me/addresses"),
  "areaId?": S,
  "note?": S,
  "expectedTotal?": d(RS, "What the customer saw for one day; 409 price_changed when it is different now"),
});
const DAY_VIEW = obj({ date: S, state: oneOf("planned", "ordered", "delivered", "skipped", "missed", "cancelled", "paused", "off"), "orderId?": S, "total?": RS, "why?": S, "can?": d(oneOf("skip", "undo"), "What the customer can still do with this day") });
const REPEAT = obj({
  id: S,
  kind: oneOf("daily", "tiffin"),
  shop: orNull(obj({ id: S, name: S })),
  lines: list(obj({ productId: I, name: S, unit: S, icon: S, "photo?": S, price: RS, qty: I })),
  weekdays: list(I),
  window: S,
  from: S,
  until: orNull(S),
  ended: B,
  to: obj({ text: S, name: S, phone: S, pincode: S, "spot?": obj({ lat: N, lng: N }) }),
  note: S,
  bill: d(orNull(DAY_BILL), "One day at today's prices"),
  problem: d(orNull(S), "Why it can't be delivered as it is"),
  pause: orNull(obj({ from: S, until: orNull(S), why: orNull(S) })),
  days: d(list(DAY_VIEW), "The coming two weeks"),
  past: d(list(DAY_VIEW), "Newest first"),
  month: obj({ delivered: I, paid: RS }),
});
const COMING = list(obj({
  date: S,
  off: d(B, "The store doesn't deliver on this day"),
  made: d(B, "The orders of this day are made already"),
  windows: list(obj({
    window: S,
    deliveries: I,
    items: list(obj({ productId: I, name: S, unit: S, icon: S, qty: I, stock: d(orNull(I), "null when it isn't counted") })),
    areas: list(obj({ name: S, deliveries: I })),
    "customers?": d(list(obj({ name: S, phone: S, area: S, items: S, orderId: orNull(S) })), "Not for riders"),
  })),
}));
const ADMIN_COMING = obj({ storeId: S, stores: list(obj({ id: S, name: S, plans: I })), days: COMING });

type Op = {
  sum: string;
  tag: string;
  about?: string;
  auth?: "customer" | "staff" | "admin" | "owner" | "rider" | "applicant";
  /** Query parameters. A key ending in "!" is required. */
  query?: Record<string, Schema>;
  body?: Schema;
  bodyOptional?: boolean;
  res: Schema;
  /** For answers that are a file, not JSON. */
  resType?: string;
  status?: number;
  /** Error codes worth handling, by HTTP status. */
  errors?: Record<number, string>;
};

function operation(method: string, path: string, o: Op) {
  const parameters = [
    ...[...path.matchAll(/\{(\w+)\}/g)].map((m) => ({ name: m[1], in: "path", required: true, schema: S })),
    ...Object.entries(o.query ?? {}).map(([k, schema]) => ({ name: k.replace("!", ""), in: "query", required: k.endsWith("!"), schema })),
  ];
  const errors: Record<number, string> = { ...o.errors };
  if (o.auth) errors[401] ??= "unauthorized";
  if (o.auth === "admin") errors[403] ??= "forbidden";
  const words = path.replace(/^\/api\//, "").replace(/[{}]/g, "").split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return {
    operationId: method + words.map((w) => w[0].toUpperCase() + w.slice(1)).join(""),
    summary: o.sum,
    ...(o.about ? { description: o.about } : {}),
    tags: [o.tag],
    security: o.auth ? [{ [`${o.auth === "admin" ? "staff" : o.auth}Token`]: [] }] : [],
    ...(parameters.length ? { parameters } : {}),
    ...(o.body ? { requestBody: { required: !o.bodyOptional, content: { "application/json": { schema: o.body } } } } : {}),
    responses: {
      [o.status ?? 200]: { description: "OK", content: { [o.resType ?? "application/json"]: { schema: o.res } } },
      ...Object.fromEntries(
        Object.entries(errors).map(([code, text]) => [code, { description: text, content: { "application/json": { schema: ref("Error") } } }]),
      ),
    },
  };
}

// ---------- Schemas ----------

const reviewKind = oneOf(...REVIEW_KINDS);
const stars: Schema = { type: "integer", minimum: 1, maximum: 5 };
const given = { stars: orNull(stars), text: S };
const promotions = obj({
  featured: d(obj({ title: S, titleTe: orNull(S), productIds: list(I) }), "The home page's featured row, in this order; empty: no row"),
  referral: d(orNull(obj({ referrerReward: RS, friendReward: RS, minOrder: RS })), "null: referrals are off"),
});
const box = { id: S, name: S, icon: S, items: list(obj({ id: d(I, "Product id"), qty: I })) };
const kidsLists = d(obj({ snacks: list(I), stationery: list(I) }), "Kids corner's picture lists: product ids, in this order");
const boxes = d(obj({ kids: list(obj({ ...box, nameTe: orNull(S) })), gym: list(obj({ ...box, nameTe: orNull(S) })), diet: list(obj({ ...box, nameTe: orNull(S) })), ration: list(obj({ ...box, nameTe: orNull(S) })), kidsLists }), "Ready boxes the admin made, only those on sale. A box costs what its products cost today; put its products in the cart");
const adminBox = { ...box, nameTe: S, on: B };
const adminBoxes = { kids: list(obj(adminBox)), gym: list(obj(adminBox)), diet: list(obj(adminBox)), ration: list(obj(adminBox)), kidsLists };
const people = obj({ customers: I, shops: obj({ total: I, on: I, byKind: list(obj({ kind: S, name: S, count: I })) }), branches: d(I, "Pakkinti Basket stores, the main one included"), riders: obj({ total: I, canLogIn: I, online: I }) });
const message = { title: { ...S, maxLength: 80 }, body: { ...S, maxLength: 300 }, "titleTe?": d({ ...S, maxLength: 80 }, "Telugu"), "bodyTe?": d({ ...S, maxLength: 300 }, "Telugu") };
const audience = obj({ customers: I, phones: d(I, "Phones that agreed to offers"), push: oneOf("firebase", "dummy") });
const referral = obj({
  on: B, code: orNull(S), link: orNull(S), "referrerReward?": RS, "friendReward?": RS, "minOrder?": d(RS, "Smallest first order that earns the reward"),
  friends: list(obj({ joinedAt: MS, rewardedAt: orNull(MS), reward: RS })), earned: RS,
  joined: d(orNull(obj({ rewardedAt: orNull(MS), reward: RS, minOrder: RS })), "Set when this customer used a friend's code"),
  canJoin: d(B, "May still enter a friend's code"),
});
const together = obj({
  code: S,
  link: S,
  areaId: S,
  areaName: S,
  startedBy: d(orNull(S), "First name"),
  mine: B,
  myOrderId: orNull(S),
  closesAt: MS,
  open: B,
  homes: d(I, "Homes that have ordered"),
  maxHomes: I,
  minItems: d(RS, "Least amount of items for each home"),
  deliveryFee: RS,
  deliveryNow: d(RS, "Each home's delivery charge if it closed now"),
  deliveryNext: d(RS, "With one more home"),
});
const adminPromotions = { featured: obj({ title: S, titleTe: S, ids: list(I) }), referral: obj({ on: B, referrerReward: RS, friendReward: RS, minOrder: RS }), codesShown: B };

const gymPrice = obj({ on: B, gym: orNull(obj({ name: S, active: B })), price: d(orNull(obj({ code: S, title: S, description: S, kind: oneOf("percent"), value: I, maxDiscount: RS, minOrder: RS })), "Taken off by the server on every order without a coupon; null: no group price now") });
const adminGyms = obj({ price: obj({ on: B, percent: I, maxDiscount: RS, minOrder: RS }), gyms: list(obj({ id: S, name: S, code: S, active: B, createdAt: MS, members: I, orders: I, given: RS })) });
const packetFacts = {
  "nutrition?": d(orNull(obj({ per: oneOf(...PER), ...Object.fromEntries(NUTRIENTS.map((n) => [`${n.key}?`, d(N, `${n.label}, ${n.unit}`)])) })), "From the packet. A missing number is not known: show that, never a guess."),
  "food?": d(orNull(obj({ "diet?": oneOf(...DIETS), "jain?": B, "peanuts?": oneOf(...PEANUTS) })), "A missing fact is not known, never safe"),
};

const town = { id: S, name: S, city: d(S, "Mandal"), "cityTe?": S, pincode: S, etaMinutes: I, lat: N, lng: N, "radiusKm?": N, villages: d(list(list(S)), "[English, Telugu]"), "villagesOnly?": B };

const shopKind = oneOf(...SHOP_KINDS.map((k) => k.id));

const product = {
  id: I,
  slug: S,
  name: S,
  brand: S,
  category: d(S, "Category slug"),
  subcategory: S,
  unit: d(S, "Pack size, such as 500 g"),
  price: RS,
  mrp: RS,
  icon: d(S, "Emoji used as the picture until real photos exist"),
  description: S,
  "tags?": list(S),
  group: d(S, "Products with the same group are pack sizes of one item"),
  rating: d(N, "Customers' average, 1 to 5. Show it only when ratingCount is above 0."),
  ratingCount: I,
  stock: I,
  inStock: B,
  discount: d(I, "Percent off the MRP"),
  ...packetFacts,
};
const bulkAbout =
  "Send one of file (base64 of an .xlsx or .csv whose first row names the columns), text (cells pasted from a sheet, or a typed list such as: Chicken biryani half 120 full 220) or items. A row that matches a product by id, or by name and size, changes it; other rows add one. Rows with a mistake are left out and say why. With dryRun nothing is saved. Up to 500 rows.";
const bulkBody = obj({
  "file?": S,
  "text?": S,
  "items?": list({ type: "object" }),
  "dryRun?": B,
  "section?": d(S, "Local shops: section for new items whose row has none"),
  "veg?": d(B, "Restaurants: for new items whose row doesn't say"),
  "rx?": d(B, "Medical shops: for new items whose row doesn't say"),
});
const bulkRes = obj({
  dryRun: B,
  added: I,
  updated: I,
  same: I,
  errors: I,
  rows: list(obj({ row: I, action: oneOf("add", "update", "same", "error"), "id?": I, name: S, unit: S, "section?": S, "price?": RS, "was?": d(RS, "The old price"), "veg?": B, "sizes?": S, "addons?": S, "error?": S })),
});
const bulkErrors = { 400: "missing_field, bad_file, no_header, empty_list, too_many", 413: "too_big" };
const nutrition = orNull(obj({ per: oneOf(...PER), ...Object.fromEntries(NUTRIENTS.map((n) => [`${n.key}?`, d(N, `${n.label}, ${n.unit}`)])) }));
const foodFacts = orNull(obj({ "diet?": oneOf(...DIETS), "jain?": d(B, "No onion, garlic, potato or other roots"), "peanuts?": oneOf(...PEANUTS) }));
const itemOption = { name: S, price: RS, "veg?": d(B, "Add-ons at food shops"), "off?": d(B, "Sold out for now"), "nutrition?": d(nutrition, "Of this size, or what this add-on brings") };
const shopItem = {
  ...product,
  subcategory: d(S, "The section it is listed under"),
  stock: d(I, "50000 or more: the shop doesn't count units"),
  "veg?": B,
  "rx?": d(B, "Needs a doctor's prescription. Never sent to customers."),
  "photo?": d(S, "Photo id: the picture is at /photos/{id}. Without one show icon."),
  "pending?": d(B, "Medical shops: waits for the admin's approval. Never sent to customers."),
  "sizes?": d(list(obj({ id: I, ...itemOption })), "Pick one. Each has its full price; the item's own price is the cheapest one's. To order a size and add-ons, productId is id + 1000000000 x (size id + 100 x the sum of 2^(add-on id - 1))"),
  "addons?": d(list(obj({ id: I, ...itemOption })), "Pick any. The price is on top. Add-ons named Less oil, Less salt, No sugar and Extra protein are the healthy choices: show them apart from extras such as raita"),
  "nutrition?": d(nutrition, "Typed by the shop. Missing or null: not known, so show nothing. With sizes, each size has its own"),
  "food?": d(foodFacts, "Typed by the shop. Missing or null: not known, never safe"),
  "recipe?": d(S, "GET /api/shops/{id} only: slug of the recipe kit to cook this dish at home"),
};

const address = {
  label: oneOf("Home", "Work", "Parents", "Other"),
  name: S,
  phone: d(S, "10 digits"),
  line1: S,
  area: S,
  "landmark?": S,
  city: S,
  state: S,
  pincode: d(S, "6 digits"),
  "spot?": d(obj({ lat: N, lng: N }), "The house on the map, when the customer marked it. Dropped when the address changes and no new spot is sent; null clears it."),
};

const items: Schema = d(map({ type: "integer", minimum: 1, maximum: 20 }), 'Quantity by product id, such as {"11": 2, "1": 1}');
const fees = list(obj({ key: S, label: S, amount: RS }));
const okBody = obj({ ok: B });
const lang = oneOf("en", "te");
const page = { page: I, limit: I };
const storeStatus = oneOf(...STORE_STATUSES);
const lunch = obj({
  code: S,
  link: S,
  shop: obj({ id: S, name: S, icon: S }),
  areaId: S,
  startedBy: d(orNull(S), "First name"),
  mine: d(B, "Started by me"),
  closesAt: MS,
  status: d(oneOf("open", "closed", "ordered", "cancelled"), "closed: the time to choose is over, the starter can still order"),
  people: d(I, "How many have picked"),
  maxPeople: I,
  picks: d(list(obj({ id: S, name: S, me: B, lines: list(obj({ productId: I, name: S, unit: S, icon: S, price: RS, qty: I, "gone?": d(B, "Sold out") })), subtotal: RS })), "Everyone's for the starter, only their own for others"),
  myName: d(orNull(S), "null: send name with the first pick"),
  bill: d(orNull(obj({ subtotal: RS, delivery: RS, fees: list(obj({ key: S, label: S, amount: RS })), total: RS })), "For the starter"),
  problem: d(orNull(S), "For the starter: why it can't be ordered as it is"),
  order: orNull(obj({ id: d(orNull(S), "For the starter"), status: storeStatus, pay: d(orNull(RS), "My part"), total: d(orNull(RS), "For the starter") })),
});
const lunchRes = obj({ lunch });

const complaint = {
  id: S,
  topic: oneOf(...COMPLAINT_TOPICS.map((t) => t.id)),
  orderId: orNull(S),
  status: d(oneOf("open", "answered", "closed"), "open: waits for Pakkinti Basket; answered: waits for the customer"),
  createdAt: MS,
  updatedAt: MS,
  unread: d(B, "An answer the customer hasn't opened yet"),
  messages: list(obj({ id: S, at: MS, from: oneOf("customer", "store"), text: S, photos: d(list(S), "Photo ids, opened at /api/me/photos/{id} or /api/admin/photos/{id}") })),
};
const sentPhotos = d({ ...list(S), maxItems: 3 }, "JPEG, PNG or WebP as base64, shrunk on the phone to a few hundred KB each");

const khata = {
  status: d(oneOf("none", "pending", "approved", "paused"), "none: not asked for yet; pending: waiting for the store"),
  limit: RS,
  name: S,
  phone: S,
  appliedAt: orNull(MS),
  approvedAt: orNull(MS),
  due: RS,
  overdue: d(RS, "Part of due from earlier months"),
  spent: RS,
  paid: RS,
  advance: RS,
  available: d(RS, "How much more can be bought on khata"),
  dueBy: MS,
  purchases: list(obj({ id: d(S, "Order id"), placedAt: MS, total: RS })),
  payments: list(obj({ id: S, amount: RS, at: MS, method: S, "by?": S })),
};
const memberInput = { name: S, phone: S, relation: oneOf(...RELATIONS), "limit?": orNull(d(RS, "Monthly limit. null or 0 means no limit.")) };

const riderProfile = { id: S, name: S, phone: S, vehicle: S, rating: N, online: B };
const riderSummary = {
  id: S,
  stage: oneOf("offer", "accepted", "at_store", "picked", "arrived", "delivered", "failed", "cancelled"),
  storeStatus,
  placedAt: MS,
  area: orNull(obj({ id: S, name: S, lat: N, lng: N })),
  km: N,
  payout: d(RS, "Pay for this trip, without the tip"),
  tip: RS,
  itemCount: I,
  collect: d(RS, "Money to take at the door. 0 when already paid."),
  slot: orNull(d(obj({ date: S, window: S }), "Delivery time the customer picked. null means as soon as possible.")),
  "together?": d(obj({ homes: I, place: I, tripPay: RS }), "Neighbours' orders: one trip for all homes. Accepting or passing one does it for all. payout is this order's part of tripPay."),
};
const riderDay = { deliveries: I, pay: d(RS, "Trip pay"), tips: RS, bonus: d(RS, "Incentives earned"), km: N, total: d(RS, "pay + tips + bonus") };
const payPeriod = oneOf("day", "week", "month");
const payMonth = d(S, "2026-12, India time");
const riderMonths = list(obj({ month: payMonth, ...riderDay }));
const riderMonth = obj({ month: payMonth, ...riderDay, days: list(obj({ date: S, ...riderDay })), incentives: list(obj({ at: MS, per: payPeriod, trips: I, amount: RS })) });
const riderIncentive = { id: S, per: payPeriod, trips: d(I, "Deliveries needed in the period"), amount: RS, from: MS };
/** A rider or store owner asks for their account to be deleted. */
const closing = (tag: string, auth: "rider" | "owner"): Record<string, Op> => {
  const res = obj({ requestedAt: orNull(MS) });
  return {
    get: { sum: "When they asked for their account to be deleted", tag, auth, res },
    post: { sum: "Ask the admin to delete the account", tag, auth, about: "The admin settles the money first, then deletes it.", body: obj({ confirm: B }), status: 201, res, errors: { 400: "confirm_needed", 409: "demo_login" } },
    delete: { sum: "Keep the account after all", tag, auth, res },
  };
};
const riderPayment = { id: S, at: MS, amount: RS, method: oneOf("cash", "upi", "bank"), note: S };
const riderPayRes = obj({
  rider: obj({ id: S, name: S, phone: S, active: B }),
  payTo: orNull(d(obj({ "upi?": S, "holder?": S, "account?": S, "ifsc?": S }), "Where the rider wants to be paid, if they registered in the app")),
  earned: d(RS, "Everything earned since the first trip"),
  paid: RS,
  due: d(RS, "earned minus paid"),
  months: riderMonths,
  month: riderMonth,
  payments: list(obj({ ...riderPayment, by: S, cancelled: orNull(obj({ at: MS, by: S })) })),
});
const payTo = obj({ "upi?": S, "holder?": S, "account?": S, "ifsc?": S });
const shopPayment = { ...riderPayment, direction: d(oneOf("to_shop", "from_shop"), "to_shop: Pakkinti Basket paid the shop") };
const shopMoneyOf = (payments: Schema) =>
  obj({
    shop: obj({ id: S, name: S, phone: S, ownerName: S }),
    payTo: orNull(payTo),
    orders: d(I, "Delivered orders"),
    earned: d(RS, "The shop's part of every delivered order: its items, less refunds"),
    held: d(RS, "Customers' cash the shop took itself (collected orders, or delivered by the shop)"),
    paid: d(I, "Paid to the shop, less what it paid back. Can be below 0."),
    due: d(I, "earned minus held minus paid. Above 0: the shop has to be paid. Below 0: the shop has to pay."),
    recent: list(obj({ id: S, at: MS, bill: RS, refunds: RS, payment: S, share: RS, held: RS })),
    payments,
  });
const shopMoneyRes = shopMoneyOf(list(obj({ ...shopPayment, by: S, cancelled: orNull(obj({ at: MS, by: S })) })));
const ownerMoneyRes = shopMoneyOf(list(obj(shopPayment)));
const moneySplit = obj({ orders: I, customers: d(I, "Bills after refunds"), shops: I, riders: d(I, "Trip pay and tips"), you: d(I, "What is left; can be below 0") });
const dropSpot = obj({ lat: N, lng: N, exact: d(B, "false: only the middle of the village, because the customer did not mark the house") });
const pickupSpot = obj({ name: S, lat: N, lng: N });

const voiceItem = obj({ name: S, unit: S, icon: S, price: RS, mrp: RS, stock: I, counted: B });
const voiceAction: Schema = {
  type: "object",
  description:
    "type is add-item (name, unit, price, and the other fields of a new item), price (productId, price, mrp?), stock-set (productId, qty), stock-add (productId, add), available (productId, on), accept, preparing or ready (orderIds), reject (orderId, reason), add-section (name) or store-open (open).",
  properties: { type: oneOf("add-item", "price", "stock-set", "stock-add", "available", "accept", "preparing", "ready", "reject", "add-section", "store-open") },
  required: ["type"],
  additionalProperties: true,
};

const schemas: Record<string, Schema> = {
  Rider: obj(riderProfile),
  RiderForStore: obj({
    ...riderProfile,
    active: B,
    demo: B,
    storeId: d(S, "main, or the store the rider delivers for"),
    location: orNull(obj({ lat: N, lng: N, at: MS })),
    openOrders: list(S),
    cashInHand: d(RS, "Store cash the rider still holds"),
    deposits: list(obj({ id: S, at: MS, amount: RS, by: S })),
    createdAt: MS,
  }),
  RiderOffer: obj(riderSummary),
  RiderOrder: d(
    obj({
      ...riderSummary,
      payment: S,
      acceptedAt: MS,
      reachedStoreAt: orNull(MS),
      pickedAt: orNull(MS),
      arrivedAt: orNull(MS),
      deliveredAt: orNull(MS),
      failed: orNull(obj({ at: MS, reason: S })),
      collected: orNull(obj({ method: oneOf("cash", "upi"), amount: RS, at: MS })),
      "bagReady?": B,
      "bags?": orNull(I),
      "codeNeeded?": B,
      "store?": obj({ name: S, address: S, lat: N, lng: N }),
      "customer?": obj({ name: S, phone: S }),
      "address?": S,
      "drop?": orNull(dropSpot),
      "mapsUrl?": d(S, "Directions in Google Maps"),
      "items?": list(obj({ name: S, unit: S, icon: S, qty: I })),
    }),
    "Store, customer, address and items are left out once the order is finished",
  ),
  Error: obj({
    error: { ...obj({ code: d(S, "Stable name to check in code"), message: d(S, "Text that can be shown to the user") }), additionalProperties: true },
  }),
  User: obj({ id: S, phone: S, name: orNull(S), email: orNull(S), wallet: RS, createdAt: MS }),
  Address: obj({ id: S, ...address, "isDefault?": B }),
  AddressInput: obj({ ...Object.fromEntries(Object.entries(address).map(([k, v]) => [k === "state" ? "state?" : k, v])), "isDefault?": B }),
  Product: obj(product),
  ProductWithSizes: obj({ ...product, variants: list(ref("Product")) }),
  Category: obj({ slug: S, name: S, icon: S, subcategories: list(S) }),
  Coupon: obj({
    code: S,
    title: S,
    description: S,
    minOrder: RS,
    kind: oneOf("flat", "percent", "free-delivery"),
    value: d(I, "Rupees for flat, percent for percent"),
    "maxDiscount?": RS,
    "until?": d(S, "Last day it works, YYYY-MM-DD"),
    "firstOrder?": d(B, "Only for a customer's first order"),
    "used?": d(B, "true when the logged-in customer has used it; each coupon works once per customer"),
  }),
  AdminCoupon: {
    allOf: [
      ref("Coupon"),
      obj({
        active: B,
        "from?": d(S, "First day it works, YYYY-MM-DD"),
        "maxUses?": d(I, "For all customers together"),
        createdAt: MS,
        uses: I,
        given: d(RS, "Discount given so far"),
        state: oneOf("on", "off", "scheduled", "ended", "used-up"),
      }),
    ],
  },
  Review: obj({
    id: S,
    userId: S,
    kind: reviewKind,
    target: d(S, "Product, shop or rider id"),
    label: d(S, "What was rated, in words"),
    orderId: S,
    storeId: S,
    stars,
    "text?": S,
    "name?": d(S, "The customer's first name"),
    hidden: d(B, "The comment is hidden from customers; the stars still count"),
    at: MS,
  }),
  OrderReview: obj({
    orderId: S,
    rated: d(B, "true once anything in it has been rated"),
    products: list(obj({ productId: I, name: S, icon: S, unit: S, ...given })),
    store: obj({ id: S, name: S, ...given }),
    rider: orNull(obj({ name: S, ...given })),
  }),
  ServiceArea: obj({ id: S, name: S, city: S, pincode: S, etaMinutes: I, lat: N, lng: N, villages: list(list(S)), "villagesOnly?": B, "radiusKm?": N }),
  Shop: obj({
    id: d(S, "ST03. Its item ids are 3000001, 3000002 and so on."),
    name: S,
    kind: shopKind,
    icon: S,
    logo: d(S, "Photo id, or blank: the picture is at /photos/{id}"),
    photo: d(S, "The shop itself; a photo id, or blank"),
    about: S,
    address: S,
    phone: S,
    areaName: d(S, "Where the shop is"),
    licence: d(S, "FSSAI or drug licence number. Must be shown on the shop's page."),
    licenceName: orNull(S),
    legalName: d(S, "Business name, when it differs"),
    gstin: S,
    inHours: d(B, "false: closed by its hours. true and not open: closed by the owner for now"),
    open: B,
    opensAt: S,
    closesAt: S,
    allDay: B,
    etaMinutes: I,
    paused: d(B, "Deliveries to the area asked about are paused"),
    itemCount: I,
    sample: list(S),
    rating: d(N, "Customers' average, 1 to 5. Show it only when ratingCount is above 0."),
    ratingCount: I,
  }),
  ShopItem: obj(shopItem),
  ShopItemInput: obj({
    name: S,
    section: d(S, "Free text, such as Starters"),
    unit: S,
    price: d(RS, "Leave out when sizes are sent"),
    "sizes?": d(list(obj({ "id?": I, ...itemOption })), "The whole list, up to 10; [] removes them. Send each id back to keep it"),
    "addons?": d(list(obj({ "id?": I, ...itemOption })), "The whole list, up to 16"),
    "mrp?": RS,
    "icon?": S,
    "description?": S,
    "stock?": I,
    "available?": d(B, "Instead of stock: true sells without counting, false is sold out"),
    "veg?": d(B, "Must be sent for a restaurant's items"),
    "rx?": d(B, "Needs a doctor's prescription, so customers can't order it. Must be sent for a medical shop's items."),
    "nutrition?": d(nutrition, "Calories, protein and so on, only as the shop knows them. With sizes, send it on each size. null: not known"),
    "food?": d(foodFacts, "null: not known"),
    "photo?": d(S, "Photo id from POST /api/owner/photos. Blank takes the photo off."),
  }),
  Quote: obj({
    items: list(obj({ productId: I, name: S, unit: S, price: RS, mrp: RS, qty: I, lineTotal: RS })),
    count: I,
    subtotal: RS,
    mrpTotal: RS,
    saved: RS,
    delivery: RS,
    handling: RS,
    fees,
    pickup: orNull(d(obj({ name: S, address: S, phone: S, "lat?": N, "lng?": N }), "Where the customer can collect it themselves; null when they can't")),
    coupon: orNull(S),
    groupPrice: d(B, "The discount is a gym's group price; coupon then holds the gym's code"),
    discount: RS,
    "freeDelivery?": d(B, "The coupon pays the delivery charge"),
    tip: RS,
    total: d(RS, "What the customer pays. Send it as expectedTotal when placing the order."),
    toFreeDelivery: RS,
    areaId: S,
    store: obj({ id: d(S, "Store serving this area (main or ST01...)"), name: S, open: B, opensAt: S, closesAt: S, "zonePaused?": B, "local?": d(B, "A local shop"), "delivers?": d(B, "Local shop: whether it delivers to this area") }),
    accepts: d(obj({ coupons: B, khata: B }), "Both false for a local shop"),
  }),
  OrderInput: obj({
    items,
    "addressId?": d(S, "A saved address. Or send address and pincode."),
    "address?": S,
    "pincode?": S,
    "spot?": d(obj({ lat: N, lng: N }), "The house on the map, sent along with address. Ignored when it is far from the delivery area."),
    payment: obj({ kind: d(oneOf("upi", "card", "netbanking", "wallet", "kart_wallet", "cod", "khata"), "wallet is another company's wallet such as Paytm; kart_wallet is the customer's Pakkinti Basket balance"), "label?": S }),
    "coupon?": S,
    "tip?": { type: "integer", minimum: 0, maximum: 500 },
    "areaId?": S,
    "expectedTotal?": d(RS, "The total shown to the customer. The order is refused with price_changed if it is no longer right."),
    "forOther?": d(obj({ name: S, phone: S, "hidePrices?": B }), "Someone else receives the order"),
    "slot?": d(obj({ date: S, window: S }), "Delivery time picked by the customer: today or tomorrow in India (2026-12-23) and one of 7 – 9 AM, 9 – 11 AM, 12 – 2 PM, 5 – 7 PM, 7 – 9 PM. Left out: as soon as possible. Not for local shops."),
    "pickup?": d(B, "true: the customer collects it at the store (see pickup in the quote). No address or tip; areaId picks the store; cod is then paid at the store."),
    "note?": d(S, "Delivery instructions, up to 120 characters"),
    "together?": d(S, "Code of a shared order (POST /api/together) to put this order in. Not with slot, pickup or a local shop's items."),
    "orderedBy?": d(obj({ id: S }), "Family owner only: the family member this order is for"),
  }),
  Order: obj({
    id: S,
    placedAt: MS,
    status: d(oneOf("placed", "packed", "out", "ready", "delivered", "cancelled"), "Step to show the customer. ready: packed, for an order they collect themselves"),
    storeStatus: d(storeStatus, "Exact status set by the store"),
    "storeId?": d(S, "The store serving the order's area; left out for the main store"),
    "pickup?": d(obj({ name: S, address: S, phone: S, "lat?": N, "lng?": N }), "The customer collects it here with deliveryCode; no rider"),
    "shop?": d(obj({ id: S, name: S, kind: shopKind, icon: S, phone: S, address: S, lat: N, lng: N, "etaMinutes?": I, "rideMinutes?": I }), "The local shop it was ordered from"),
    "statusHistory?": list(obj({ status: storeStatus, at: MS, "by?": S })),
    progress: obj({
      step: d(I, "0 placed, 1 packing, 2 out for delivery (or ready to collect), 3 delivered (or collected)"),
      delivered: B,
      cancelled: B,
      secondsLeft: d(I, "Rough time until delivery"),
      fraction: N,
    }),
    canCancel: B,
    "review?": d(oneOf("open", "done"), "Customer only, on delivered orders: open can still be rated, done was rated (and can be changed)"),
    lines: list(obj({ productId: I, slug: S, name: S, icon: S, unit: d(S, "With size and add-ons: Full + Raita"), "size?": S, "extras?": list(S), price: RS, mrp: RS, qty: I })),
    subtotal: RS,
    saved: RS,
    delivery: RS,
    handling: RS,
    "platformFee?": d(obj({ amount: RS, paidBy: oneOf("customer", "shop") }), "What Pakkinti Basket earns on the order. Paid by the customer: also a line in fees, inside total."),
    "fees?": fees,
    "coupon?": S,
    "discount?": RS,
    "tip?": RS,
    total: RS,
    address: S,
    "spot?": d(obj({ lat: N, lng: N }), "The house on the map, when the customer marked it"),
    "areaId?": S,
    payment: S,
    "paymentKind?": S,
    "paid?": B,
    "riderAssigned?": d(B, "False until a rider takes the order. Don't show rider before that."),
    "deliveryCode?": d(S, "Customer only: the 4-digit code to tell the rider at the door"),
    rider: obj({ name: S, phone: S, rating: N, vehicle: S }),
    "cancelledAt?": MS,
    "cancel?": obj({ reason: S, by: oneOf("customer", "store"), refund: RS, "refundTo?": oneOf("wallet", "source", "none") }),
    "bankRefunds?": d(list(obj({ id: S, amount: RS, at: MS, status: oneOf("waiting", "sent", "done", "wallet"), "tries?": N })), "Orders paid online: money going back to the account the customer paid from. wallet: the bank refused it, so it is in the Pakkinti wallet"),
    "forOther?": obj({ name: S, phone: S, hidePrices: B }),
    "slot?": d(obj({ date: S, window: S }), "Delivery time the customer picked; left out means as soon as possible"),
    "note?": d(S, "Delivery instructions from the customer"),
    "together?": d(obj({ code: S, closesAt: MS, "homes?": d(I, "Homes sharing the delivery charge; left out while neighbours can still join, 1 when nobody did"), "place?": I, "back?": d(RS, "Taken off the delivery charge when it closed"), "free?": B }), "Ordered with neighbours"),
    "lunch?": d(obj({ code: S, people: list(obj({ name: S, items: list(obj({ productId: I, name: S, unit: S, qty: I })), pay: d(RS, "Their dishes plus an equal part of delivery and fees") })) }), "Office group lunch: whose dish is whose. Write the name on each box"),
    "orderedBy?": obj({ id: S, name: S }),
    "issues?": list(ref("Issue")),
    "fulfilment?": d({ type: "object" }, "Packing details used by the store screens"),
    "userId?": d(S, "Customer id, only for the store team"),
  }),
  Issue: obj({
    id: S,
    productId: I,
    qty: I,
    kind: oneOf("missing", "damaged", "wrong", "expired"),
    "note?": S,
    "photo?": B,
    "photos?": d(list(S), "Photo ids, opened at /api/me/photos/{id} by the customer, /api/admin/photos/{id} by the admin and /api/owner/orders/{id}/photos/{photoId} by the store"),
    at: MS,
    refund: RS,
    status: d(oneOf("refunded", "review", "declined"), "A new report is always \"review\"; the store owner or admin answers it"),
  }),
  Wallet: obj({
    balance: RS,
    transactions: list(obj({ id: S, at: MS, amount: d(RS, "Negative when money was spent"), note: S })),
    shared: orNull(d(obj({ family: S, owner: S }), "Set when this is the family's shared wallet")),
    "ownBalance?": d(RS, "A family member's own money, usable again after leaving the family"),
  }),
  Khata: obj(khata),
  KhataForStore: obj({ userId: S, ...khata }),
  Family: obj({
    id: S,
    name: S,
    code: d(S, "Invite code to share"),
    me: d(S, "Member id of the person logged in"),
    isOwner: B,
    homeAddress: orNull(d(obj({ ...address, "isDefault?": B }), "Shared home address")),
    spentThisMonth: RS,
    members: list(
      obj({
        id: S,
        name: S,
        phone: S,
        relation: oneOf(...RELATIONS),
        owner: B,
        joined: d(B, "Has logged in and joined with the code"),
        limit: orNull(d(RS, "Monthly limit. null means no limit.")),
        spent: RS,
        left: orNull(RS),
      }),
    ),
  }),
  FamilyMemberInput: obj(memberInput),
  RegularList: obj({
    items: map(I),
    lines: list(obj({ product: ref("Product"), qty: I })),
    total: RS,
    updatedAt: MS,
    lastAddedAt: d(MS, "When the list was last added to the cart; 0 if never"),
  }),
  RunningLowItem: obj({ key: S, name: d(S, "What they bought last"), icon: orNull(S), product: { type: "object", nullable: true, allOf: [ref("Product")] }, qty: I, everyDays: d(I, "How long the last purchase lasts"), lastAt: MS, dueAt: d(MS, "When it probably runs out") }),
  RunningLow: obj({
    on: B,
    alerts: d(B, "Messages to the inbox and phone; off until the customer asks for them"),
    items: d(list(ref("RunningLowItem")), "Running low now"),
    next: d(list(ref("RunningLowItem")), "Known, but not running low yet"),
    never: list(obj({ key: S, name: S })),
    learning: d(B, "Not enough orders yet to know anything"),
    started: d(B, "Has bought something in the last year or so"),
  }),
  Notification: obj({
    id: S,
    kind: d(oneOf("order", "offer", "help", "wallet", "reminder"), "help: an answer to a complaint; wallet: a referral reward; reminder: something they buy is running low"),
    at: MS,
    title: S,
    body: S,
    orderId: orNull(S),
    complaintId: orNull(S),
    read: B,
  }),
  Complaint: obj(complaint),
  AdminComplaint: obj({ ...complaint, storeId: orNull(S), customer: obj({ id: S, name: orNull(S), phone: S }) }),
  AppConfig: obj({
    update: obj({
      required: d(B, "Block the app until it is updated"),
      available: B,
      minVersion: orNull(S),
      latestVersion: orNull(S),
      storeUrl: orNull(S),
    }),
    maintenance: obj({ on: B, message: orNull(S) }),
    store: obj({ open: B, "why?": oneOf("hours", "admin"), opensAt: S, closesAt: S, late: B, phone: S, whatsapp: S }),
    delivery: obj({ fee: RS, freeAbove: d(RS, "Our own products only: orders from local shops always pay the fee"), handlingFee: d(RS, "Always 0 now; the platform fee replaced it"), platformFee: d(RS, "Charged on every order; comes in fees with key platform") }),
    payments: obj({ methods: list(obj({ kind: S, label: S, hint: S })), codLimit: RS, online: d(B, "Real online payment works: use POST /api/payments") }),
    login: obj({ otpLength: I, otpExpiresIn: d(I, "Seconds"), resendIn: d(I, "Seconds"), google: d(B, "Show Continue with Google"), email: d(B, "Codes by email work"), password: d(B, "Passwords work") }),
    serviceAreas: list(obj({ id: S, name: S, city: S, pincode: S, etaMinutes: I, lat: N, lng: N, villages: list(S), paused: B })),
    promotions,
    currency: S,
    languages: list(S),
    links: obj({ privacy: S, terms: S, refunds: S, help: S }),
  }),
  StaffLogin: obj({ token: S, expiresIn: d(I, "Seconds"), staff: ref("Staff") }),
  Staff: obj({ id: S, name: S, role: oneOf("admin", "packer"), "storeId?": d(S, "The packer's store; left out for the admin") }),
  ProductInput: obj({
    name: S,
    brand: S,
    category: d(S, "Category slug"),
    subcategory: S,
    unit: S,
    price: RS,
    mrp: RS,
    "icon?": S,
    "description?": S,
    "tags?": list(S),
    "group?": S,
    "stock?": I,
    ...packetFacts,
  }),
  CatalogChanges: obj({ edits: map({ type: "object" }), added: list({ type: "object" }), deleted: list(I), extraCategories: list(ref("Category")), extraSubcategories: map(list(S)) }),
  StoreSettings: obj({
    openHour: d(I, "0 to 23, India time"),
    closeHour: d(I, "0 to 23. Before openHour means after midnight."),
    forceClosed: B,
    surgeOn: B,
    surgeFee: RS,
    surgeReason: S,
    autoSurge: B,
    lateFrom: I,
    lateFee: RS,
    zones: map(obj({ paused: B, fee: RS })),
    storePhone: S,
    whatsapp: S,
  }),
  StoreNow: obj({ open: B, closedBy: orNull(d(oneOf("hours", "admin"), "admin: someone closed the store by hand")), opensAt: S, closesAt: S }),
  Payment: obj({
    id: S,
    purpose: oneOf("order", "wallet", "khata"),
    amount: RS,
    status: d(oneOf("pending", "paid", "done", "failed", "wallet"), "paid: the money came, the order is being placed. wallet: paid, but the order couldn't be placed (message says why), so the money is in the Pakkinti wallet"),
    orderId: orNull(S),
    message: orNull(S),
    expiresAt: MS,
    test: d(B, "Pretend money, on test copies"),
    payUrl: d(S, "Open this in the browser"),
    sessionId: orNull(S),
  }),
  Customer: obj({ id: S, phone: S, name: orNull(S), email: orNull(S), wallet: RS, createdAt: MS, lastLoginAt: orNull(MS) }),
};

/** Same object with every field optional, for PATCH. */
const partial = (name: string): Schema => ({ type: "object", properties: schemas[name].properties });

// ---------- Endpoints ----------

const identityRes = obj({ needPhone: B, "joinToken?": S, "email?": S, "name?": orNull(S), "user?": ref("User"), "isNew?": B, "token?": S, "expiresIn?": d(I, "Seconds"), "hasPassword?": B, "passwordToken?": d(S, "Lets the customer create a password: POST /api/me/password") });
const orderRes = obj({ order: ref("Order") });
const productRes = obj({ product: ref("Product") });
// ---------- Registration (partners.ts) ----------
const paperKind = oneOf(...Object.keys(PAPERS));
const payout = obj({ "upi?": S, "holder?": S, "account?": S, "ifsc?": S });
const applicationDetails = obj({
  "name?": S, "homeAreaId?": S, "payout?": payout,
  "kind?": shopKind, "shopName?": S, "about?": S, "address?": S, "lat?": N, "lng?": N, "shopPhone?": S, "openHour?": I, "closeHour?": I, "licence?": S, "legalName?": S, "pharmacist?": S,
  "vehicleType?": oneOf(...Object.keys(VEHICLES)), "vehicle?": S, "drivingLicence?": S,
});
const application = {
  id: S,
  phone: S,
  role: oneOf("store", "rider"),
  status: d(oneOf("draft", "submitted", "changes", "approved", "rejected"), "changes: the admin asked for a correction, see message"),
  message: S,
  details: applicationDetails,
  papers: list(obj({ kind: paperKind, label: S, required: B, sent: B, version: d(S, "Changes when the photo is replaced") })),
  missing: d(list(S), "What is still needed before it can be sent"),
  submittedAt: orNull(MS),
  draftDays: d(I, "A form that was not sent is deleted after this many days"),
};
const applicationRes = obj({ application: obj(application) });
const applicantLoginRes = obj({ token: S, expiresIn: I, application: obj(application) });
const adminApplicationSchema = obj({ ...application, phoneChecked: d(B, "false: login codes are shown on screen, so the number is not proven"), areaName: S, resultId: orNull(d(S, "The store or rider that was made")), consentAt: orNull(MS), log: list(obj({ at: MS, by: S, what: S })), createdAt: MS, updatedAt: MS });
const photoRes = obj({ photo: d(S, "Photo id"), url: S });
const photoBody = obj({ data: d(S, "JPG, PNG or WebP as base64, up to 2 MB") });

const shopItemRes = obj({ product: ref("ShopItem") });
const shopItemsRes = obj({ items: list(ref("ShopItem")), total: I, page: I, limit: I, sections: list(S), kind: obj({ id: shopKind, name: S, icon: S, licence: orNull(S), sections: list(S) }) });
const khataRes = obj({ khata: { allOf: [ref("Khata"), obj({ deliveredOrders: I, trustedAt: d(I, "Delivered orders needed for approval at once") })] } });
const familyRes = obj({ family: ref("Family") });
const paged = { limit: I, offset: I };
const reviewPage = { limit: { type: "integer", minimum: 1, maximum: 50, default: 20 }, offset: I };
const publicReviews = obj({
  rating: N,
  ratingCount: I,
  stars: d(map(I), "How many gave 5, 4, 3, 2 and 1 stars"),
  reviews: d(list(obj({ id: S, name: d(orNull(S), "First name"), stars, text: S, at: MS })), "Only the ones with a comment, newest first"),
  total: I,
});
const reviewQuery = { kind: reviewKind, maxStars: d(I, "3 finds the unhappy ones"), ...paged };
const reviewsRes = obj({ reviews: list(ref("Review")), total: I });
const setStatus: Op = {
  sum: "Move an order to the next status",
  tag: "Store team",
  auth: "staff",
  about: "Forward only. Packers can't mark an order delivered, except one the customer collects. The customer's tracking and notifications follow this.",
  body: obj({ status: oneOf("accepted", "picking", "packed", "out", "delivered"), "code?": d(S, "Store pickup: the code the customer showed") }),
  res: orderRes,
  errors: { 400: "bad_status", 403: "forbidden", 404: "not_found", 409: "order_closed, status_backwards, wrong_code" },
};

const riderOrderRes = obj({ order: ref("RiderOrder") });
const riderStep = (sum: string, errors = ""): Op => ({
  sum,
  tag: "Rider app",
  auth: "rider",
  res: riderOrderRes,
  errors: { 404: "not_found", 409: ["order_closed", errors].filter(Boolean).join(", ") },
});
const riderForStoreRes = obj({ rider: ref("RiderForStore") });
const packerRes = obj({ id: d(S, "Staff ID, such as PK04"), name: S, storeId: S, active: B, createdAt: MS, updatedAt: MS });
const storeRes = obj({
  id: S,
  name: S,
  address: S,
  phone: S,
  areaIds: list(S),
  active: d(B, "false: turned off by the admin, no login"),
  closed: d(B, "The owner's open/closed switch"),
  createdAt: MS,
  updatedAt: MS,
  owner: obj({ name: S, phone: S, mustChangePassword: B, passwordChangedAt: orNull(MS) }),
});
const ridersRes = obj({ riders: list({ allOf: [ref("RiderForStore"), obj({ today: obj({ date: S, ...riderDay }), week: obj(riderDay), month: obj(riderDay), due: d(RS, "Earned but not paid yet") })] }) });

const riderEndpoints: Record<string, Record<string, Op>> = {
  "/api/rider/login": { post: { sum: "Rider login", tag: "Rider app", body: obj({ riderId: S, pin: S }), res: obj({ token: S, expiresIn: d(I, "Seconds"), rider: ref("Rider") }), errors: { 401: "bad_login", 403: "rider_blocked", 429: "login_locked" } } },
  "/api/rider/logout": { post: { sum: "Log out and go offline", tag: "Rider app", auth: "rider", body: obj({ "deviceToken?": S }), bodyOptional: true, res: okBody } },
  "/api/rider/me": {
    get: { sum: "The rider and the cash in hand", tag: "Rider app", auth: "rider", res: obj({ rider: { allOf: [ref("Rider"), obj({ cashInHand: RS })] } }) },
    patch: { sum: "Go online or offline", tag: "Rider app", auth: "rider", body: obj({ online: B }), res: obj({ rider: ref("Rider") }), errors: { 400: "bad_field" } },
  },
  "/api/rider/devices": {
    post: { sum: "Save this phone for push messages", tag: "Rider app", auth: "rider", body: obj({ token: S, platform: oneOf("ios", "android", "web"), "lang?": oneOf("en", "te") }), res: obj({ device: obj({ platform: S, lang: S, updatedAt: MS }) }), errors: { 400: "missing_field, bad_field" } },
  },
  "/api/rider/location": {
    post: { sum: "Send the rider's position", tag: "Rider app", auth: "rider", about: "Every 10 to 20 seconds while carrying an order.", body: obj({ lat: N, lng: N }), res: okBody, errors: { 400: "bad_field" } },
  },
  "/api/rider/orders": {
    get: { sum: "Orders in hand and orders waiting for a rider", tag: "Rider app", auth: "rider", about: "available is empty while offline.", res: obj({ online: B, active: list(ref("RiderOrder")), available: list(ref("RiderOffer")) }) },
  },
  "/api/rider/orders/{id}": { get: { sum: "One of the rider's own orders", tag: "Rider app", auth: "rider", res: riderOrderRes, errors: { 404: "not_found" } } },
  "/api/rider/orders/{id}/accept": { post: { ...riderStep("Take an order"), errors: { 404: "not_found", 409: "offline, taken, not_available, too_many" } } },
  "/api/rider/orders/{id}/pass": { post: { ...riderStep("Refuse an order, or give it back before pickup"), res: okBody, errors: { 404: "not_found", 409: "already_picked" } } },
  "/api/rider/orders/{id}/at-store": { post: riderStep("Reached the store") },
  "/api/rider/orders/{id}/pickup": { post: riderStep("Picked up the bag", "not_packed") },
  "/api/rider/orders/{id}/arrived": { post: riderStep("Reached the customer", "not_picked") },
  "/api/rider/orders/{id}/deliver": {
    post: {
      ...riderStep("Hand over the order"),
      about: "Cash on delivery also needs collected. noCodeReason can replace the code when the customer can't give it; the admin sees it.",
      body: obj({ "code?": d(S, "The customer's 4-digit code"), "collected?": oneOf("cash", "upi"), "noCodeReason?": S }),
      errors: { 400: "code_needed, wrong_code, bad_field", 404: "not_found", 409: "collect_payment, not_picked, order_closed", 429: "code_locked" },
    },
  },
  "/api/rider/orders/{id}/fail": { post: { ...riderStep("Could not deliver; the bag goes back to the store", "not_picked"), body: obj({ reason: S }) } },
  "/api/rider/earnings": {
    get: { sum: "Today, the last 7 days, months, incentives, pay owed and cash in hand", tag: "Rider app", auth: "rider", res: obj({ today: obj({ date: S, ...riderDay }), week: obj(riderDay), days: list(obj({ date: S, ...riderDay })), month: obj({ month: payMonth, ...riderDay }), months: riderMonths, incentives: list(obj({ ...riderIncentive, done: d(I, "Trips so far in the current period") })), paid: RS, due: d(RS, "Earned but not paid yet"), cashInHand: RS, rates: obj({ base: RS, baseKm: d(N, "Km covered by base"), perKm: d(RS, "For each km beyond baseKm") }) }) },
  },
  "/api/rider/earnings/{month}": { get: { sum: "One month, day by day", tag: "Rider app", auth: "rider", res: riderMonth, errors: { 400: "bad_field" } } },
  "/api/rider/closing": closing("Rider app", "rider"),
  "/api/rider/payments": { get: { sum: "Pay received from the store, newest first", tag: "Rider app", auth: "rider", res: obj({ payments: list(obj(riderPayment)) }) } },
  "/api/rider/history": { get: { sum: "Delivered orders, newest first", tag: "Rider app", auth: "rider", query: paged, res: obj({ orders: list(ref("RiderOrder")) }) } },
  "/api/orders/{id}/rider": {
    get: {
      sum: "The rider and live position",
      tag: "Orders",
      auth: "customer",
      about: "location is null unless the rider has the bag and sent a position in the last 5 minutes.",
      res: obj({ assigned: B, stage: orNull(S), rider: orNull(obj({ name: S, phone: S, rating: N, vehicle: S })), location: orNull(obj({ lat: N, lng: N, at: MS })), pickup: pickupSpot, drop: orNull(dropSpot), etaMinutes: orNull(d(I, "A rough estimate from the distance, not from the roads. null when there is no live position.")) }),
      errors: { 404: "not_found" },
    },
  },
  "/api/admin/deliveries": {
    get: {
      sum: "Orders riders have right now, for the live map",
      tag: "Store team",
      auth: "admin",
      about: "location is null when the rider's phone sent nothing in the last 5 minutes.",
      res: obj({ deliveries: list(obj({ id: S, stage: S, since: d(MS, "Picked up, or accepted when not picked up yet"), area: S, address: S, rider: obj({ id: S, name: S, phone: S }), location: orNull(obj({ lat: N, lng: N, at: MS })), pickup: pickupSpot, drop: orNull(dropSpot) })) }),
    },
  },
  "/api/admin/riders": {
    get: { sum: "Every rider", tag: "Store team", auth: "admin", res: ridersRes },
    post: { sum: "Add a rider", tag: "Store team", auth: "admin", about: "The answer has the ID the rider logs in with.", body: obj({ name: S, phone: S, "vehicle?": S, pin: d(S, "4 to 6 digits"), "storeId?": d(S, "Store the rider delivers for; main when left out") }), status: 201, res: riderForStoreRes, errors: { 400: "missing_field, bad_field" } },
  },
  "/api/admin/riders/{id}": {
    patch: { sum: "Change or block a rider", tag: "Store team", auth: "admin", about: "A new PIN or active=false logs the rider out.", body: obj({ "name?": S, "phone?": S, "vehicle?": S, "pin?": S, "active?": B, "storeId?": S }), res: riderForStoreRes, errors: { 400: "bad_field", 404: "not_found" } },
  },
  "/api/admin/riders/{id}/deposits": {
    post: { sum: "Record cash the rider handed in", tag: "Store team", auth: "admin", body: obj({ amount: RS }), status: 201, res: riderForStoreRes, errors: { 400: "bad_field", 404: "not_found", 409: "too_much" } },
  },
  "/api/admin/riders/{id}/pay": {
    get: { sum: "A rider's months, payments and what the store owes", tag: "Store team", auth: "admin", query: { month: payMonth }, res: riderPayRes, errors: { 400: "bad_field", 404: "not_found" } },
  },
  "/api/admin/riders/{id}/payments": {
    post: { sum: "Record pay given to the rider", tag: "Store team", auth: "admin", about: "A record only: no money is moved. It can't be more than the store owes.", body: obj({ amount: RS, method: riderPayment.method, "note?": S }), status: 201, res: riderPayRes, errors: { 400: "bad_field", 404: "not_found", 409: "too_much" } },
  },
  "/api/admin/riders/{id}/payments/{paymentId}": {
    delete: { sum: "Cancel a payment recorded by mistake", tag: "Store team", auth: "admin", about: "It stays in the admin's list as cancelled.", res: riderPayRes, errors: { 404: "not_found" } },
  },
  "/api/admin/money": {
    get: {
      sum: "What shops and riders are owed, and how a month's orders split up",
      tag: "Store team",
      auth: "admin",
      query: { month: payMonth },
      res: obj({
        shops: list(obj({ id: S, name: S, orders: I, earned: RS, held: RS, paid: I, due: I })),
        riders: list(obj({ id: S, name: S, due: I, cashInHand: RS })),
        month: obj({ month: payMonth, local: moneySplit, own: moneySplit, incentives: RS }),
        rates: obj({ riderBase: RS, riderBaseKm: N, riderPerKm: RS }),
      }),
      errors: { 400: "bad_field" },
    },
  },
  "/api/admin/money/shops/{id}": { get: { sum: "One local shop's money", tag: "Store team", auth: "admin", res: shopMoneyRes, errors: { 404: "not_found" } } },
  "/api/admin/money/shops/{id}/payments": {
    post: { sum: "Record money paid to or by a shop", tag: "Store team", auth: "admin", about: "A record only: no money is moved. It can't be more than is owed.", body: obj({ amount: RS, direction: shopPayment.direction, method: riderPayment.method, "note?": S }), status: 201, res: shopMoneyRes, errors: { 400: "bad_field", 404: "not_found", 409: "too_much" } },
  },
  "/api/admin/money/shops/{id}/payments/{paymentId}": {
    delete: { sum: "Cancel a shop payment recorded by mistake", tag: "Store team", auth: "admin", about: "It stays in the admin's list as cancelled.", res: shopMoneyRes, errors: { 404: "not_found" } },
  },
  "/api/admin/money/shops/{id}/payout": {
    put: { sum: "Where a shop is paid", tag: "Store team", auth: "admin", body: payTo, res: shopMoneyRes, errors: { 400: "bad_upi, bad_account, bad_ifsc", 404: "not_found" } },
  },
  "/api/admin/rider-incentives": {
    get: { sum: "Trip targets running now", tag: "Store team", auth: "admin", res: obj({ incentives: list(obj(riderIncentive)) }) },
    post: { sum: "Add a trip target", tag: "Store team", auth: "admin", about: "Counts trips from the start of the current day, week (Monday) or month. In one period only the highest target reached pays.", body: obj({ per: payPeriod, trips: I, amount: RS }), status: 201, res: obj({ incentive: obj(riderIncentive) }), errors: { 400: "bad_field", 409: "exists" } },
  },
  "/api/admin/rider-incentives/{id}": {
    delete: { sum: "End a trip target", tag: "Store team", auth: "admin", about: "Riders keep what they already earned, unless it is removed within 10 minutes of adding it (a mistake).", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/admin/stores": {
    get: {
      sum: "Every store, and which store serves each delivery area",
      tag: "Stores",
      auth: "admin",
      about: "Areas no store has ticked belong to the main store (id main), whose owner login is set up with POST /api/admin/stores/main/owner.",
      res: obj({ stores: list(storeRes), shops: d(list(storeRes), "Local shops, with problems: what to fill in before customers see them"), mainStore: obj({ id: S, name: S }), areas: list(obj({ id: S, name: S, mandal: S, storeId: S })) }),
    },
    post: {
      sum: "Create a store and its owner login",
      tag: "Stores",
      auth: "admin",
      about: "Leave owner.password out to get a made-up one. The password is shown once; the owner must change it at first login.",
      body: obj({ name: S, "address?": S, "phone?": d(S, "The shop's number for customers"), "areaIds?": list(S), "kind?": d(shopKind, "Makes it a local shop with its own items. It may share areas with others."), "homeAreaId?": d(S, "Local shop: the area it is in (required)"), "licence?": S, "openHour?": I, "closeHour?": I, "prepMinutes?": I, owner: obj({ name: S, phone: d(S, "10-digit mobile, the owner's login"), "password?": d(S, "At least 6 characters") }) }),
      status: 201,
      res: obj({ store: storeRes, password: S }),
      errors: { 400: "missing_field, bad_phone, weak_password, unknown_area", 409: "phone_taken, area_taken" },
    },
  },
  "/api/admin/stores/{id}": {
    get: { sum: "One store", tag: "Stores", auth: "admin", res: obj({ store: storeRes }), errors: { 404: "not_found" } },
    patch: {
      sum: "Change a store, its areas or owner phone, or turn it off",
      tag: "Stores",
      auth: "admin",
      about: "active=false or a new owner phone signs the owner out. A turned-off store's areas go back to the main store.",
      body: obj({ "name?": S, "address?": S, "phone?": S, "areaIds?": list(S), "active?": B, "kind?": shopKind, "homeAreaId?": S, "licence?": S, "openHour?": I, "closeHour?": I, "prepMinutes?": I, "legalName?": S, "gstin?": S, "pharmacist?": S, "lat?": orNull(N), "lng?": orNull(N), "checked?": d(B, "The admin has checked the licence"), "logo?": d(S, "Photo id: the picture is at /photos/{id}"), "photo?": S, "about?": S, "owner?": obj({ "name?": S, "phone?": S }) }),
      res: obj({ store: storeRes }),
      errors: { 400: "bad_field, bad_phone, unknown_area", 404: "not_found", 409: "phone_taken, area_taken" },
    },
  },
  "/api/admin/stores/{id}/items": {
    get: { sum: "A local shop's items", tag: "Stores", auth: "admin", query: { q: S, section: S, ...page }, res: shopItemsRes, errors: { 404: "not_found" } },
    post: { sum: "Add an item to a local shop", tag: "Stores", auth: "admin", body: ref("ShopItemInput"), status: 201, res: shopItemRes, errors: { 400: "missing_field, bad_field, price_over_mrp", 404: "not_found", 409: "exists, too_many" } },
  },
  "/api/admin/stores/{id}/items/bulk": { post: { sum: "Add and change many items of a local shop", tag: "Stores", auth: "admin", about: bulkAbout, body: bulkBody, res: bulkRes, errors: { ...bulkErrors, 404: "not_found" } } },
  "/api/admin/stores/{id}/items/export": { get: { sum: "A local shop's items as a CSV sheet", tag: "Stores", auth: "admin", res: obj({ name: S, csv: S }), errors: { 404: "not_found" } } },
  "/api/admin/stores/{id}/items/{itemId}": {
    patch: { sum: "Change a local shop's item", tag: "Stores", auth: "admin", about: "A medical shop's item also takes approved: true or false.", body: partial("ShopItemInput"), res: shopItemRes, errors: { 400: "bad_field, price_over_mrp", 404: "not_found" } },
    delete: { sum: "Remove a local shop's item", tag: "Stores", auth: "admin", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/admin/stores/main/owner": {
    post: {
      sum: "Set up the main store's owner login",
      tag: "Stores",
      auth: "admin",
      about: "Also replaces the owner. Leave password out to get a made-up one (shown once); the owner must change it at first login. Reset or change the phone with /api/admin/stores/main/reset-login and PATCH /api/admin/stores/main.",
      body: obj({ name: S, phone: d(S, "10-digit mobile, the owner's login"), "password?": d(S, "At least 6 characters") }),
      status: 201,
      res: obj({ store: storeRes, password: S }),
      errors: { 400: "missing_field, bad_phone, weak_password", 409: "phone_taken" },
    },
  },
  "/api/admin/packers": {
    get: { sum: "Every packer the admin added", tag: "Store team", auth: "admin", res: obj({ packers: list(packerRes) }) },
    post: {
      sum: "Add a packer",
      tag: "Store team",
      auth: "admin",
      about: "The answer has the staff ID the packer logs in with (POST /api/staff/login).",
      body: obj({ name: S, pin: d(S, "4 to 6 digits"), "storeId?": d(S, "main (default) or ST01...") }),
      status: 201,
      res: obj({ packer: packerRes }),
      errors: { 400: "missing_field, bad_field, bad_store" },
    },
  },
  "/api/admin/packers/{id}": {
    patch: {
      sum: "Change a packer's PIN or store, or block them",
      tag: "Store team",
      auth: "admin",
      about: "A new PIN or active=false logs the packer out.",
      body: obj({ "name?": S, "pin?": S, "storeId?": S, "active?": B }),
      res: obj({ packer: packerRes }),
      errors: { 400: "bad_field, bad_store", 404: "not_found" },
    },
  },
  "/api/admin/stores/{id}/reset-login": {
    post: {
      sum: "Reset the owner's password",
      tag: "Stores",
      auth: "admin",
      about: "Signs every phone out. Leave password out to get a made-up one; the owner must change it at next login.",
      body: obj({ "password?": S }),
      bodyOptional: true,
      res: obj({ store: storeRes, password: S }),
      errors: { 400: "weak_password", 404: "not_found" },
    },
  },
  "/api/admin/orders/{id}/rider": {
    put: { sum: "Give an order to a rider", tag: "Store team", auth: "admin", about: "riderId null puts the order back on offer.", body: obj({ riderId: orNull(S) }), res: orderRes, errors: { 400: "bad_rider", 404: "not_found", 409: "order_closed, already_picked, already_out" } },
  },
};

// ---------- Store owner app ----------

const ownerOp = (o: Omit<Op, "tag" | "auth">): Op => ({ ...o, tag: "Store owner", auth: "owner" });
const only = (name: string, keys: string[]): Schema => ({
  type: "object",
  properties: Object.fromEntries(Object.entries(schemas[name].properties as Record<string, Schema>).filter(([k]) => keys.includes(k))),
});
const ownerSettingsRes = obj({
  settings: ref("StoreSettings"),
  store: ref("StoreNow"),
  "shop?": d(obj({ id: S, name: S, kind: shopKind, address: S, phone: S, licence: S, licenceName: orNull(S), openHour: I, closeHour: I, prepMinutes: I, legalName: S, gstin: S, pharmacist: S, logo: S, photo: S, about: S, checked: B, lat: orNull(N), lng: orNull(N), areaIds: list(S), problems: d(list(S), "Why customers can't see the shop yet") }), "Local shops only"),
});
const ownerKhataRes = obj({ khata: ref("KhataForStore") });

const customerGroups = list(oneOf(...CUSTOMER_GROUPS.slice(1)));
const customerNote = orNull(obj({ text: S, at: MS }));
const adminCustomer = obj({
  customer: { allOf: [ref("Customer"), obj({ addresses: list(ref("Address")) })] },
  stats: obj({ orders: I, cancelled: I, spent: RS, averageOrder: RS, firstOrderAt: orNull(MS), lastOrderAt: orNull(MS) }),
  groups: customerGroups,
  buysMost: list(obj({ productId: I, name: S, icon: S, unit: S, qty: I, orders: I })),
  khata: { allOf: [ref("KhataForStore")], nullable: true },
  note: customerNote,
  orders: list(ref("Order")),
  blocked: orNull(obj({ at: MS, reason: S })),
  reviews: list(ref("Review")),
});
const couponRules = {
  kind: oneOf("flat", "percent", "free-delivery"),
  "value?": d(I, "Rupees for flat, percent for percent"),
  "maxDiscount?": d(RS, "Needed for percent"),
  "minOrder?": d(RS, "Must be more than value for flat"),
  "from?": d(S, "YYYY-MM-DD"),
  "until?": d(S, "YYYY-MM-DD"),
  "maxUses?": I,
  "firstOrder?": B,
  "active?": B,
};

const ownerLoginRes = obj({
  token: S,
  expiresIn: d(I, "Seconds"),
  owner: obj({ name: S, phone: S }),
  store: obj({ id: d(S, "main, or a store the admin created (ST01...)"), name: S, "kind?": d(shopKind, "Only for local shops, whose owners manage their own items") }),
  mustChangePassword: d(B, "Show the change-password screen (POST /api/owner/password)"),
});

const ownerEndpoints: Record<string, Record<string, Op>> = {
  "/api/partner": {
    get: { sum: "What the registration form offers", tag: "Registration", about: "open is false while registration is closed.", res: obj({ open: B, kinds: list(obj({ id: shopKind, name: S, icon: S, licenceName: orNull(S) })), vehicles: list(obj({ id: S, name: S, licence: B })), areas: list(obj({ id: S, name: S, mandal: S, nameTe: d(S, "Telugu"), mandalTe: S })) }) },
  },
  "/api/partner/register": {
    post: { sum: "Start a registration", tag: "Registration", about: "Ask for the code with POST /api/auth/send-otp first. Riders choose a 6-digit PIN as the password. When codes go out by SMS, this also replaces a forgotten password.", body: obj({ role: oneOf("store", "rider"), phone: S, otp: S, otpToken: S, password: S }), status: 201, res: applicantLoginRes, errors: { 400: "weak_password, otp_wrong, otp_expired", 409: "already_partner, already_started", 503: "registration_closed" } },
  },
  "/api/partner/login": {
    post: { sum: "Open a registration again", tag: "Registration", body: obj({ phone: S, password: S }), res: applicantLoginRes, errors: { 401: "bad_login", 429: "login_locked" } },
  },
  "/api/partner/me": {
    get: { sum: "Your registration", tag: "Registration", auth: "applicant", res: applicationRes },
    patch: { sum: "Save what is filled in so far", tag: "Registration", auth: "applicant", body: applicationDetails, res: applicationRes, errors: { 400: "bad_field, unknown_area", 409: "already_sent" } },
    delete: { sum: "Delete your registration and its photos", tag: "Registration", auth: "applicant", res: okBody, errors: { 409: "already_approved" } },
  },
  "/api/partner/papers/{kind}": {
    get: { sum: "One of your own photos", tag: "Registration", auth: "applicant", res: obj({ type: S, data: d(S, "base64") }), errors: { 404: "not_found" } },
    put: { sum: "Add or replace a photo", tag: "Registration", auth: "applicant", about: "Private: only you and the admin can open it. The logo and the photo of the shop are shown to customers after approval.", body: photoBody, res: applicationRes, errors: { 400: "bad_photo", 409: "already_sent", 413: "photo_too_big", 507: "storage_full" } },
    delete: { sum: "Remove a photo", tag: "Registration", auth: "applicant", res: applicationRes, errors: { 409: "already_sent" } },
  },
  "/api/partner/submit": {
    post: { sum: "Send the registration to the admin", tag: "Registration", auth: "applicant", body: obj({ consent: B }), res: applicationRes, errors: { 400: "incomplete, consent_needed, bad_licence, bad_upi, bad_account, bad_ifsc", 409: "already_sent" } },
  },
  "/api/admin/partners": {
    get: { sum: "Registrations to answer", tag: "Registration", auth: "admin", query: { status: oneOf("submitted", "changes", "approved", "rejected") }, res: obj({ applications: list(adminApplicationSchema), counts: map(I) }) },
  },
  "/api/admin/partners/closings": {
    get: { sum: "Riders and stores who asked for their account to be deleted", tag: "Registration", auth: "admin", res: obj({ closings: list(obj({ id: S, role: oneOf("rider", "store"), ref: d(S, "Rider or store id"), name: S, phone: S, at: MS, blocker: d(S, "What must be settled first; blank when it can be deleted"), due: d(RS, "Still to be paid to them; below 0 when they owe") })) }) },
  },
  "/api/admin/partners/closings/{id}": {
    delete: { sum: "Delete that rider's or store's account", tag: "Registration", auth: "admin", about: "Erases the login, personal details, papers and bank details. Order and payment records stay.", res: okBody, errors: { 404: "not_found", 409: "not_settled" } },
  },
  "/api/admin/partners/{id}": {
    get: { sum: "One registration", tag: "Registration", auth: "admin", res: obj({ application: adminApplicationSchema }), errors: { 404: "not_found" } },
    delete: { sum: "Delete a registration with its papers and bank details", tag: "Registration", auth: "admin", about: "An approved store or rider keeps working.", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/admin/partners/{id}/decision": {
    post: { sum: "Approve, ask for a correction, or reject", tag: "Registration", auth: "admin", about: "Approving makes the store or rider, with the password or PIN the person chose.", body: obj({ action: oneOf("approve", "changes", "reject"), "message?": d(S, "Shown to the person; needed for changes and reject"), "areaIds?": d(list(S), "Stores: where it delivers"), "checked?": d(B, "Stores: the licence was checked"), "storeId?": d(S, "Riders: the store they deliver for") }), res: obj({ application: adminApplicationSchema }), errors: { 400: "missing_field, unknown_area", 404: "not_found", 409: "already_answered, busy, phone_taken" } },
  },
  "/api/admin/partners/{id}/papers/{kind}": {
    get: { sum: "A private paper, as the picture itself", tag: "Registration", auth: "admin", res: d(S, "The image"), errors: { 404: "not_found" } },
  },
  "/api/admin/stores/{id}/photos": {
    post: { sum: "Upload a picture for a local shop", tag: "Stores", auth: "admin", about: "Then send its id as an item's photo, or as the shop's logo or photo.", body: photoBody, status: 201, res: photoRes, errors: { 400: "bad_photo", 404: "not_found", 413: "photo_too_big" } },
  },
  "/api/owner/photos": { post: ownerOp({ sum: "Upload a picture for an item or the shop", about: "Local shops only. Then send its id as an item's photo, or as logo or photo in the settings.", body: photoBody, status: 201, res: photoRes, errors: { 400: "bad_photo", 403: "admin_only", 413: "photo_too_big" } }) },
  "/api/owner/login": {
    post: {
      sum: "Store owner login",
      tag: "Store owner",
      about: "Lasts 30 days. With a first or reset password (mustChangePassword) every other /api/owner route answers 403 password_change_needed until POST /api/owner/password. After that every /api/owner route works on this store's orders, stock and riders only. A reset, new phone or password change logs out every phone.",
      body: obj({ phone: S, password: S }),
      res: ownerLoginRes,
      errors: { 401: "bad_login", 403: "store_off", 429: "login_locked", 503: "owner_login_off" },
    },
  },
  "/api/owner/logout": { post: { sum: "Log out", tag: "Store owner", body: obj({ "deviceToken?": d(S, "Also stops order alerts on this phone") }), bodyOptional: true, res: okBody } },
  "/api/owner/me": {
    get: { sum: "Is the owner logged in", tag: "Store owner", res: obj({ owner: orNull(obj({ name: S, phone: S })), "store?": obj({ id: S, name: S, "kind?": shopKind }), "mustChangePassword?": B }) },
  },
  "/api/owner/password": {
    post: ownerOp({
      sum: "Change the owner's password",
      about: "Signs out every other phone; the answer is a fresh login for this one. Not for the demo login.",
      body: obj({ current: S, next: d(S, "At least 6 characters") }),
      res: ownerLoginRes,
      errors: { 400: "weak_password, same_password", 401: "bad_password", 409: "demo_login", 429: "login_locked" },
    }),
  },
  "/api/owner/devices": {
    post: ownerOp({
      sum: "Get a push for each new order on this phone",
      about: 'Also sent when a customer cancels. The push data is {kind: "owner_order", orderId, event: "new" | "cancelled"}.',
      body: obj({ token: S, platform: oneOf("ios", "android", "web"), "lang?": lang }),
      status: 201,
      res: obj({ device: obj({ platform: S, lang }) }),
      errors: { 400: "missing_field, bad_field" },
    }),
  },
  "/api/owner/home": {
    get: ownerOp({
      sum: "Home screen: open or closed, today's sales, open orders, low stock, what needs an answer",
      res: obj({
        store: ref("StoreNow"),
        today: obj({ orders: I, revenue: RS, cancelled: I, averageOrder: RS, byStatus: map(I) }),
        openOrders: obj({ total: I, latest: list(ref("Order")) }),
        lowStock: obj({ total: I, items: list(obj({ productId: I, name: S, unit: S, stock: I })) }),
        waiting: obj({ newOrders: I, refundRequests: I, khataRequests: I }),
      }),
    }),
  },
  "/api/owner/orders": {
    get: ownerOp({ sum: "Every customer's orders", query: { status: oneOf("open", ...STORE_STATUSES), since: MS, ...paged }, res: obj({ orders: list(ref("Order")), total: I }), errors: { 400: "bad_status" } }),
  },
  "/api/owner/orders/{id}": {
    get: ownerOp({ sum: "One order, with the customer's phone number", res: obj({ order: ref("Order"), customer: orNull(obj({ id: S, name: orNull(S), phone: S })) }), errors: { 404: "not_found" } }),
  },
  "/api/owner/orders/{id}/status": {
    post: ownerOp({
      sum: "Move an order to the next status",
      about: "Forward only. The customer's tracking and notifications follow this.",
      body: obj({ status: oneOf("accepted", "picking", "packed", "out", "delivered"), "code?": d(S, "Store pickup: the code the customer showed") }),
      res: orderRes,
      errors: { 400: "bad_status", 404: "not_found", 409: "order_closed, status_backwards, wrong_code" },
    }),
  },
  "/api/owner/orders/{id}/cancel": {
    post: ownerOp({ sum: "Cancel an order; money paid goes back to the customer's wallet", body: obj({ reason: S }), res: orderRes, errors: { 400: "missing_field", 404: "not_found", 409: "cannot_cancel" } }),
  },
  "/api/owner/orders/{id}/rider": {
    put: ownerOp({ sum: "Give an order to a rider", about: "riderId null puts the order back on offer.", body: obj({ riderId: orNull(S) }), res: orderRes, errors: { 400: "bad_rider", 404: "not_found", 409: "order_closed, already_picked, already_out" } }),
  },
  "/api/owner/riders": { get: ownerOp({ sum: "Riders: online, open orders, pay and store cash in hand", res: ridersRes }) },
  "/api/owner/riders/{id}/deposits": {
    post: ownerOp({ sum: "Record cash the rider handed in", body: obj({ amount: RS }), status: 201, res: riderForStoreRes, errors: { 400: "bad_field", 404: "not_found", 409: "too_much" } }),
  },
  "/api/owner/reviews": {
    get: ownerOp({ sum: "Ratings customers gave for this store's orders, newest first", query: reviewQuery, res: reviewsRes, errors: { 400: "bad_field" } }),
  },
  "/api/owner/customers": {
    get: ownerOp({
      sum: "Customers with what they spent, when they last ordered and what they owe",
      about: `regular: ${REGULAR_ORDERS} or more orders in 60 days. quiet: no order for ${QUIET_DAYS} days. new: at most one order. khata: money due.`,
      query: { q: d(S, "Phone, name or note"), group: oneOf(...CUSTOMER_GROUPS), sort: oneOf(...CUSTOMER_SORTS), ...paged },
      res: obj({
        customers: list(obj({ id: S, name: orNull(S), phone: S, createdAt: MS, orders: I, spent: RS, lastOrderAt: orNull(MS), khataDue: RS, groups: customerGroups, note: orNull(S) })),
        total: I,
        counts: map(I),
      }),
      errors: { 400: "bad_field" },
    }),
  },
  "/api/owner/customers/{id}": {
    get: ownerOp({
      sum: "One customer: addresses, totals, what they buy most, khata, note and orders",
      about: "Notes are per store. Stores other than the main one get khata and email as null, and only the addresses they deliver to.",
      res: obj({
        customer: { allOf: [ref("Customer"), obj({ addresses: list(ref("Address")) })] },
        stats: obj({ orders: I, cancelled: I, spent: RS, averageOrder: RS, firstOrderAt: orNull(MS), lastOrderAt: orNull(MS) }),
        groups: customerGroups,
        buysMost: list(obj({ productId: I, name: S, icon: S, unit: S, qty: I, orders: I })),
        khata: { allOf: [ref("KhataForStore")], nullable: true },
        note: customerNote,
        orders: list(ref("Order")),
      }),
      errors: { 404: "not_found" },
    }),
    patch: ownerOp({ sum: "Save the store's private note; blank removes it", body: obj({ note: S }), res: obj({ note: customerNote }), errors: { 400: "bad_field", 404: "not_found" } }),
  },
  "/api/owner/refunds": {
    get: ownerOp({
      sum: "Refund requests waiting for an answer, oldest first",
      res: obj({ requests: list(obj({ orderId: S, userId: S, item: S, payment: S, orderTotal: RS, issue: ref("Issue") })) }),
    }),
  },
  "/api/owner/orders/{id}/issues/{issueId}": {
    post: ownerOp({
      sum: "Approve or decline a refund request",
      about: "Approving pays the customer's wallet at once, or takes it off their khata.",
      body: obj({ action: oneOf("approve", "decline"), "amount?": d(RS, "To refund less than was asked") }),
      res: orderRes,
      errors: { 400: "bad_field", 404: "not_found", 409: "already_answered" },
    }),
  },
  "/api/owner/products": {
    get: ownerOp({ sum: "Products with stock", about: "At the owner's own store's prices. For a branch, category=own lists the products only it sells and category=hidden the shared ones it doesn't; each also has own, hidden and, when the branch has its own price, shared: { price, mrp }.", query: { q: S, category: S, lowStock: oneOf("1"), ...page }, res: obj({ items: list(ref("Product")), total: I, ...page }) }),
    post: ownerOp({ sum: "Add a product", about: "A branch's product is sold only in that branch's areas. Local shops send ShopItemInput instead, and their lists also have sections and kind (as in GET /api/admin/stores/{id}/items).", body: ref("ProductInput"), status: 201, res: productRes, errors: { 400: "missing_field, bad_field, price_over_mrp" } }),
  },
  "/api/owner/products/{id}": {
    patch: ownerOp({ sum: "Change a price, stock or details", about: "A branch changes price, mrp, stock and hidden of a shared product, for its own areas only; price: null goes back to the shared price.", body: only("ProductInput", OWNER_PRODUCT_FIELDS), res: productRes, errors: { 400: "bad_field, price_over_mrp", 403: "admin_only", 404: "not_found" } }),
    delete: ownerOp({ sum: "Remove a local shop's item or a branch's own product", res: okBody, errors: { 403: "admin_only", 404: "not_found" } }),
  },
  "/api/owner/products/bulk": { post: ownerOp({ sum: "Add and change many products at once", about: bulkAbout, body: bulkBody, res: bulkRes, errors: bulkErrors }) },
  "/api/owner/products/export": { get: ownerOp({ sum: "The store's products as a CSV sheet, to edit and send back to bulk", res: obj({ name: S, csv: S }) }) },
  "/api/owner/ready-list": {
    get: ownerOp({ sum: "Common products to copy from when adding an item", query: { q: S, ...page }, res: obj({ items: list(obj({ name: S, unit: S, icon: S })), total: I }) }),
  },
  "/api/owner/stock": {
    post: ownerOp({
      sum: "Update stock for one or many products",
      about: "For each product send qty (units on the shelf after a count) or add (new units that arrived; negative for damaged ones).",
      body: obj({ items: list(obj({ productId: I, "qty?": I, "add?": I })) }),
      res: obj({ stock: list(obj({ productId: I, name: S, stock: I })) }),
      errors: { 400: "bad_field", 404: "not_found" },
    }),
  },
  "/api/owner/voice": {
    get: ownerOp({
      sum: "Voice commands: examples to try, item names for speech recognition, and what voice changed before",
      res: obj({ examples: list(S), hints: list(S), log: list(obj({ id: S, at: MS, by: S, heard: S, action: voiceAction, say: S, status: oneOf("done") })) }),
    }),
    post: ownerOp({
      sum: "Understand a spoken or typed command. Changes nothing.",
      about: "confirm: show the choices, let the owner correct the action, then send it to /api/owner/voice/run. mustPick: no choice is clearly right, so don't preselect one. answer: just show and read it out.",
      body: obj({ "text?": S, "texts?": d(list(S), "What the phone heard, best guess first; the first that makes sense is used") }),
      res: obj({
        kind: oneOf("answer", "confirm", "unknown"),
        heard: S,
        say: S,
        "choices?": list(obj({ title: S, "detail?": S, "warning?": S, "now?": voiceItem, action: voiceAction })),
        "mustPick?": B,
        "orders?": list(ref("Order")),
        "items?": list(voiceItem),
        "lines?": list(obj({ k: S, v: S })),
        "sections?": list(S),
        "categories?": list(obj({ slug: S, name: S, icon: S, subcategories: list(S) })),
      }),
      errors: { 400: "missing_field, bad_field" },
    }),
  },
  "/api/owner/voice/run": {
    post: ownerOp({
      sum: "Do what the owner confirmed, and keep a record of it",
      about: "The same requestId twice is done once. undo is an action that puts it back.",
      body: obj({ action: voiceAction, "heard?": S, "requestId?": S }),
      res: obj({ id: S, say: S, "undo?": voiceAction }),
      errors: { 400: "missing_field, bad_field, price_over_mrp", 403: "admin_only", 404: "not_found", 409: "exists, in_progress, bad_status, order_closed, cannot_cancel" },
    }),
  },
  "/api/owner/settings": {
    get: ownerOp({ sum: "Hours, areas and fees, and whether the store is open now", res: ownerSettingsRes }),
    patch: ownerOp({
      sum: "Open or close the store, change hours, pause an area, switch the surge fee",
      about: "Fee amounts are the admin's, so only paused can be sent for a zone. Local shops send any of forceClosed, openHour, closeHour, prepMinutes, phone, address, licence, legalName, gstin, pharmacist, about, logo and photo (photo ids from POST /api/owner/photos, blank to remove), and lat with lng (where the shop is on the map).",
      body: { type: "object", properties: { ...(only("StoreSettings", OWNER_SETTINGS).properties as object), zones: map(obj({ paused: B })) } },
      res: ownerSettingsRes,
      errors: { 400: "bad_field", 403: "admin_only" },
    }),
  },
  "/api/owner/closing": closing("Store owner", "owner"),
  "/api/owner/money": {
    get: ownerOp({ sum: "A local shop's money with Pakkinti Basket", about: "Local shops only: our own stores get not_found.", res: ownerMoneyRes, errors: { 404: "not_found" } }),
  },
  "/api/owner/money/payout": {
    put: ownerOp({ sum: "Where the shop is paid", body: payTo, res: ownerMoneyRes, errors: { 400: "bad_upi, bad_account, bad_ifsc", 404: "not_found" } }),
  },
  "/api/owner/sales": {
    get: ownerOp({
      sum: "Sales report",
      about: "Counts back from today in India time. Cancelled orders are left out.",
      query: { days: { type: "integer", minimum: 1, maximum: 90, default: 7 } },
      res: obj({
        days: I,
        from: S,
        to: S,
        orders: I,
        cancelled: I,
        sales: RS,
        refunds: RS,
        net: d(RS, "Sales minus refunds"),
        averageOrder: RS,
        cashToCollect: d(RS, "Cash on delivery orders not delivered yet"),
        byDay: list(obj({ date: S, orders: I, sales: RS })),
        byPayment: list(obj({ kind: S, orders: I, sales: RS })),
        topProducts: list(obj({ productId: I, name: S, unit: S, qty: I, sales: RS })),
      }),
      errors: { 400: "bad_field" },
    }),
  },
  "/api/owner/khata": { get: ownerOp({ sum: "Every khata, requests first", res: obj({ khatas: list(ref("KhataForStore")) }) }) },
  "/api/owner/khata/{userId}": {
    patch: ownerOp({
      sum: "Approve, pause or close a khata, or change its limit",
      body: obj({ "action?": oneOf("approve", "pause", "resume", "close"), "limit?": RS }),
      res: ownerKhataRes,
      errors: { 400: "missing_field, bad_field", 404: "not_found", 409: "bad_status" },
    }),
  },
  "/api/owner/khata/{userId}/payments": {
    post: ownerOp({ sum: "Record cash paid at the store", body: obj({ amount: RS }), status: 201, res: ownerKhataRes, errors: { 400: "bad_field, too_much", 404: "not_found", 409: "nothing_due" } }),
  },
};

const endpoints: Record<string, Record<string, Op>> = {
  ...riderEndpoints,
  ...ownerEndpoints,
  "/api/app/config": {
    get: {
      sum: "Settings the app needs when it opens",
      tag: "App",
      about: "Forced or optional update, maintenance message, store hours, fees, payment methods, delivery areas and links.",
      query: { "platform!": oneOf("ios", "android"), version: d(S, "Installed app version, such as 1.2.0") },
      res: ref("AppConfig"),
      errors: { 400: "bad_field" },
    },
  },
  "/api/openapi.json": { get: { sum: "This description of the API", tag: "App", res: { type: "object" } } },
  "/api/health": { get: { sum: "Is the API up?", tag: "App", res: { ...obj({ ok: B, database: S }), additionalProperties: true }, errors: { 503: "Database can't be reached" } } },

  "/api/auth/send-otp": {
    post: {
      sum: "Send a login code",
      tag: "Login",
      body: obj({ phone: d(S, "10 digits, no +91") }),
      res: obj({ otpToken: d(S, "Send it back with the code"), expiresIn: I, resendIn: I, "demoOtp?": d(S, "The code itself, only while SMS is a dummy") }),
      errors: { 400: "invalid_phone", 429: "otp_cooldown, otp_limit", 502: "sms_failed" },
    },
  },
  "/api/auth/verify-otp": {
    post: {
      sum: "Log in with the code",
      tag: "Login",
      about: "Keep the token in the phone's secure storage (Keychain or Keystore) and send it as Authorization: Bearer. It lasts 30 days.",
      body: obj({ phone: S, otp: S, otpToken: S, "joinToken?": d(S, "From POST /api/auth/google or /api/auth/email/verify: links that login to this phone number") }),
      res: obj({ user: ref("User"), isNew: B, linked: d(B, "The Google or email login was linked"), hasPassword: B, "passwordToken?": d(S, "Lets the customer create a password: POST /api/me/password"), token: S, expiresIn: d(I, "Seconds") }),
      errors: { 400: "invalid_phone, invalid_otp, otp_wrong, otp_expired, otp_used, otp_session", 429: "otp_locked" },
    },
  },
  "/api/auth/options": { get: { sum: "Which ways to log in are on, besides the phone number", tag: "Login", res: obj({ google: B, email: B, password: B }) } },
  "/api/auth/methods": {
    post: { sum: "Does this customer have a password?", tag: "Login", about: "If not, send a code.", body: obj({ login: d(S, "Phone number or email address") }), res: obj({ password: B }), errors: { 400: "bad_field", 429: "too_many", 503: "login_off" } },
  },
  "/api/auth/password": {
    post: { sum: "Log in with a password", tag: "Login", about: "An email address works once it was proven with a code or by Google.", body: obj({ login: d(S, "Phone number or email address"), password: S }), res: obj({ user: ref("User"), isNew: B, token: S, expiresIn: d(I, "Seconds") }), errors: { 400: "bad_field", 401: "bad_login", 429: "login_locked", 503: "login_off" } },
  },
  "/api/me/password": {
    post: { sum: "Create or replace the password", tag: "Login", auth: "customer", about: "Within 15 minutes of logging in with a code. Replacing one ends every other login, so keep the new token.", body: obj({ password: d(S, "8 to 100 characters"), passwordToken: d(S, "From the login") }), res: obj({ token: S, expiresIn: d(I, "Seconds") }), errors: { 400: "weak_password", 403: "code_needed", 503: "login_off" } },
  },
  "/api/auth/email/send": {
    post: { sum: "Send a login code by email", tag: "Login", body: obj({ email: S }), res: obj({ emailToken: d(S, "Send it back with the code"), expiresIn: I, resendIn: I }), errors: { 400: "bad_email", 429: "otp_cooldown, otp_limit", 501: "email_off", 502: "email_failed", 503: "login_off" } },
  },
  "/api/auth/email/verify": {
    post: { sum: "Log in with the code from the email", tag: "Login", about: "Answers like POST /api/auth/google: the first time, needPhone is true.", body: obj({ email: S, otp: S, emailToken: S }), res: identityRes, errors: { 400: "bad_email, invalid_otp, otp_wrong, otp_expired, otp_used, otp_session", 429: "otp_locked", 503: "login_off" } },
  },
  "/api/auth/google/start": {
    get: { sum: "Open Google's login page", tag: "Login", about: "Open it in the phone's browser, never in a web view: Google refuses those. The customer comes back to pakkintibasket://google (app), /app/google (webapp) or /login/google (web) with code and state, or with error.", query: { "to!": oneOf("web", "webapp", "app"), "challenge!": d(S, "base64url SHA-256 of a random verifier of 43 to 128 characters") }, status: 307, res: d(S, "A redirect to Google"), errors: { 400: "bad_field", 503: "login_off" } },
  },
  "/api/auth/google/callback": { get: { sum: "Only Google sends customers here", tag: "Login", status: 302, res: d(S, "A redirect to the app or website") } },
  "/api/auth/google": {
    post: {
      sum: "Log in with Google",
      tag: "Login",
      about: "The first time, needPhone is true: check the phone number with send-otp and verify-otp and send joinToken along. Later logins need no SMS.",
      body: obj({ code: S, state: S, verifier: S }),
      res: identityRes,
      errors: { 400: "google_expired, google_no_email", 429: "too_many", 502: "google_failed", 503: "login_off" },
    },
  },
  "/api/auth/me": { get: { sum: "Who is logged in", tag: "Login", res: obj({ user: { type: "object", nullable: true, allOf: [ref("User")] } }) } },
  "/api/auth/logout": {
    post: { sum: "Log out", tag: "Login", about: "Clears the web cookie. An app also deletes its saved token, after DELETE /api/me/devices.", res: okBody },
  },

  "/api/me": {
    get: { sum: "Profile and saved addresses", tag: "Account", auth: "customer", res: obj({ user: ref("User"), addresses: list(ref("Address")) }) },
    patch: { sum: "Change name or email", tag: "Account", auth: "customer", body: obj({ "name?": S, "email?": S }), res: obj({ user: ref("User") }), errors: { 400: "bad_field, bad_email" } },
    delete: {
      sum: "Delete the account",
      tag: "Account",
      auth: "customer",
      about:
        "Can't be undone. Removes the profile, addresses, wallet, devices and notifications, and logs out everywhere. The store keeps its sales records without the customer's details. The phone number can sign up again.",
      query: { "confirm!": oneOf("true"), forfeitWallet: d(oneOf("true", "false"), "Send true after the customer agrees to lose their wallet money") },
      res: okBody,
      errors: { 400: "confirm_needed", 409: "open_orders, khata_due, wallet_balance" },
    },
  },
  "/api/me/addresses": {
    get: { sum: "Saved addresses", tag: "Account", auth: "customer", res: obj({ addresses: list(ref("Address")) }) },
    post: { sum: "Add an address", tag: "Account", auth: "customer", body: ref("AddressInput"), status: 201, res: obj({ address: ref("Address") }), errors: { 400: "missing_field, bad_field, too_many_addresses" } },
  },
  "/api/me/addresses/{id}": {
    patch: { sum: "Change an address", tag: "Account", auth: "customer", body: partial("AddressInput"), res: obj({ address: ref("Address") }), errors: { 400: "bad_field", 404: "not_found" } },
    delete: { sum: "Remove an address", tag: "Account", auth: "customer", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/me/devices": {
    post: {
      sum: "Turn on push messages for this phone",
      tag: "Notifications",
      auth: "customer",
      about: "Call after login, when the app opens, and whenever Firebase gives a new token. Android: create the notification channels \"orders\" and \"offers\".",
      body: obj({
        token: d(S, "Firebase registration token or installation ID (FID)"),
        platform: oneOf("ios", "android", "web"),
        "lang?": lang,
        "offers?": d(B, "The customer agreed to offer messages. Default false."),
        "appVersion?": S,
      }),
      status: 201,
      res: obj({ device: obj({ platform: S, lang, offers: B, appVersion: orNull(S), updatedAt: MS }) }),
      errors: { 400: "missing_field, bad_field" },
    },
    delete: { sum: "Stop push messages on this phone", tag: "Notifications", auth: "customer", about: "Call before logging out.", query: { "token!": S }, res: okBody, errors: { 400: "missing_field" } },
  },
  "/api/me/notifications": {
    get: {
      sum: "Notification inbox, newest first",
      tag: "Notifications",
      auth: "customer",
      query: { limit: { type: "integer", minimum: 1, maximum: 100, default: 30 }, before: d(MS, "nextBefore from the last page"), lang },
      res: obj({ unread: I, notifications: list(ref("Notification")), nextBefore: orNull(MS) }),
    },
  },
  "/api/me/notifications/read": {
    post: { sum: "Mark notifications as read", tag: "Notifications", auth: "customer", body: obj({ "ids?": list(S), "all?": B }), res: obj({ unread: I }), errors: { 400: "bad_field" } },
  },

  "/api/me/complaints": {
    get: { sum: "My complaints, last changed first", tag: "Complaints", auth: "customer", res: obj({ complaints: list(ref("Complaint")) }) },
    post: {
      sum: "Write a complaint, with photos if they help",
      tag: "Complaints",
      auth: "customer",
      body: obj({ topic: oneOf(...COMPLAINT_TOPICS.map((t) => t.id)), text: S, "orderId?": S, "photos?": sentPhotos }),
      res: obj({ complaint: ref("Complaint") }),
      status: 201,
      errors: { 400: "bad_field, bad_photo", 404: "not_found (order)", 409: "too_many_open, too_many_photos", 413: "photo_too_big", 429: "too_many_messages" },
    },
  },
  "/api/me/complaints/{id}": {
    get: { sum: "One complaint; marks the answer as read", tag: "Complaints", auth: "customer", res: obj({ complaint: ref("Complaint") }), errors: { 404: "not_found" } },
    post: {
      sum: "Add a message, or close it with { close: true }",
      about: "Writing on a closed complaint opens it again, up to 30 days after it was closed.",
      tag: "Complaints",
      auth: "customer",
      body: obj({ "text?": S, "photos?": sentPhotos, "close?": B }),
      res: obj({ complaint: ref("Complaint") }),
      errors: { 400: "missing_field, bad_photo", 404: "not_found", 409: "closed, too_long, too_many_photos", 429: "too_many_messages" },
    },
  },
  "/api/me/photos/{id}": { get: { sum: "A photo I sent (the picture itself)", tag: "Complaints", auth: "customer", res: d(S, "image/jpeg, image/png or image/webp"), errors: { 404: "not_found" } } },
  "/api/admin/photos/{id}": { get: { sum: "A photo a customer sent (the picture itself)", tag: "Complaints", auth: "admin", res: d(S, "image/jpeg, image/png or image/webp"), errors: { 404: "not_found" } } },
  "/api/owner/orders/{id}/photos/{photoId}": {
    get: { sum: "The customer's photo from a refund request on this order (the picture itself)", tag: "Complaints", auth: "owner", res: d(S, "image/jpeg, image/png or image/webp"), errors: { 404: "not_found" } },
  },
  "/api/admin/complaints": {
    get: {
      sum: "Customers' complaints, last changed first",
      tag: "Complaints",
      auth: "admin",
      query: { status: oneOf("open", "answered", "closed"), userId: S, limit: { type: "integer", minimum: 1, maximum: 200, default: 100 } },
      res: obj({ complaints: list(ref("AdminComplaint")), counts: obj({ open: I, answered: I, closed: I }) }),
    },
  },
  "/api/admin/complaints/{id}": {
    get: { sum: "One complaint", tag: "Complaints", auth: "admin", res: obj({ complaint: ref("AdminComplaint") }), errors: { 404: "not_found" } },
    post: { sum: "Answer, close, or both. The customer is told about an answer.", tag: "Complaints", auth: "admin", body: obj({ "text?": S, "close?": B }), res: obj({ complaint: ref("AdminComplaint") }), errors: { 400: "missing_field", 404: "not_found" } },
  },

  "/api/categories": { get: { sum: "Categories", tag: "Shop", res: obj({ categories: list({ allOf: [ref("Category"), obj({ productCount: I })] }) }) } },
  "/api/products": {
    get: {
      sum: "Search and list products",
      tag: "Shop",
      query: {
        q: d(S, "Search text, in English, Telugu or spoken names such as kandipappu"),
        category: S,
        subcategory: S,
        brand: S,
        tag: S,
        sort: oneOf("relevance", "price-asc", "price-desc", "discount"),
        inStock: oneOf("1"),
        areaId: d(S, "The customer's delivery area: stock is that area's store's"),
        page: I,
        limit: { type: "integer", minimum: 1, maximum: 100, default: 24 },
      },
      res: obj({ items: list(ref("Product")), total: I, ...page }),
    },
  },
  "/api/products/{id}": { get: { sum: "One product, by id or slug, with its pack sizes", tag: "Shop", query: { areaId: d(S, "Stock of the store serving this area") }, res: obj({ product: ref("ProductWithSizes") }), errors: { 404: "not_found" } } },
  "/api/shops": {
    get: {
      sum: "Local shops delivering to an area, by type",
      tag: "Shop",
      query: { areaId: S, kind: shopKind, q: d(S, "Shop or item name") },
      res: obj({ kinds: list(obj({ id: shopKind, name: S, icon: S, count: I })), shops: list(ref("Shop")) }),
    },
  },
  "/api/shops/{id}": {
    get: {
      sum: "One local shop and everything it sells",
      tag: "Shop",
      about: "Put its items in the cart like any product. One order holds items from one shop only.",
      query: { areaId: S },
      res: obj({ shop: ref("Shop"), delivers: d(B, "Whether it delivers to areaId"), sections: list(S), items: list(ref("ShopItem")) }),
      errors: { 404: "not_found" },
    },
  },
  "/api/recipes/{slug}/dishes": {
    get: {
      sum: "A recipe's dish ready-made, from restaurants delivering to an area",
      tag: "Shop",
      about: "Open restaurants first, then the cheapest. Empty when none sells it now.",
      query: { areaId: S },
      res: obj({
        dishes: list(obj({
          id: I, name: S, icon: S, "photo?": S, "veg?": B,
          price: d(RS, "The cheapest size"),
          from: d(B, "Other sizes cost more"),
          shop: obj({ id: S, name: S, open: B, opensAt: S, etaMinutes: I, rating: N, ratingCount: I }),
        })),
      }),
      errors: { 404: "not_found" },
    },
  },
  "/api/products/{id}/reviews": { get: { sum: "What customers say about a product", tag: "Shop", about: "{id} is the product's number.", query: reviewPage, res: publicReviews } },
  "/api/shops/{id}/reviews": { get: { sum: "What customers say about a local shop", tag: "Shop", query: reviewPage, res: publicReviews } },
  "/api/coupons": { get: { sum: "Coupons that work now", tag: "Shop", about: "Made by the store, so the list can be empty: hide offers then.", res: obj({ coupons: list(ref("Coupon")) }) } },
  "/api/serviceability": {
    get: {
      sum: "Do we deliver here?",
      tag: "Shop",
      query: { pincode: S, lat: N, lng: N },
      res: obj({ serviceable: B, "area?": ref("ServiceArea"), "areas?": list(ref("ServiceArea")), "pincode?": S, "lat?": N, "lng?": N }),
      errors: { 400: "bad_pincode, missing_field" },
    },
  },
  "/api/store": {
    get: {
      sum: "Is the store open, and which extra fees apply now",
      tag: "Shop",
      query: { areaId: S },
      res: obj({ open: B, "why?": S, opensAt: S, closesAt: S, late: B, areaId: S, zonePaused: B, busy: d(B, "Many orders right now, so the busy-hour fee applies unless a surge fee is on"), fees, storePhone: S, whatsapp: S, pickup: obj({ on: B, address: S }), settings: { type: "object" } }),
    },
  },
  "/api/catalog": {
    get: { sum: "The store's catalogue changes, all stock and ratings", tag: "Shop", about: "Used by the website. Apps should use /api/products.", query: { areaId: d(S, "Stock of the store serving this area") }, res: obj({ catalog: ref("CatalogChanges"), stock: map(I), ratings: d(map(list(N)), "[average, how many] by product id"), at: MS }) },
  },
  "/api/cart/quote": {
    post: {
      sum: "The exact bill for a cart",
      tag: "Orders",
      body: obj({ items, "coupon?": S, "tip?": RS, "areaId?": S, "pickup?": d(B, "Bill for collecting it at the store: no delivery charge, no tip") }),
      res: ref("Quote"),
      errors: { 400: "empty_cart, unknown_product, too_many_items, bad_coupon, coupon_not_valid", 409: "coupon_used, pickup_off" },
    },
  },
  "/api/orders": {
    get: { sum: "The customer's orders, newest first", tag: "Orders", auth: "customer", query: { limit: { type: "integer", minimum: 1, maximum: 200, default: 50 } }, res: obj({ orders: list(ref("Order")) }) },
    post: {
      sum: "Place an order",
      tag: "Orders",
      auth: "customer",
      body: ref("OrderInput"),
      status: 201,
      res: orderRes,
      errors: { 400: "empty_cart, unknown_product, bad_address, not_serviceable, bad_payment, cod_limit, coupon_not_valid, khata_not_here", 403: "account_blocked (the store stopped this customer from ordering)", 409: "pickup_off, one_shop, needs_prescription, shop_not_here, shop_unavailable, store_closed, zone_paused, price_changed, out_of_stock, wallet_low, khata_not_active, khata_limit, family_limit, coupon_used, together_closed, together_full, together_area, together_min, together_twice, together_slot, together_delivery, together_own", 501: "payments_not_ready" },
    },
  },
  "/api/together": {
    get: { sum: "The shared order I started that is still open, or null", tag: "Orders", auth: "customer", res: obj({ group: orNull(together) }) },
    post: {
      sum: "Start a shared order, to order with neighbours",
      tag: "Orders",
      auth: "customer",
      about: "Share the link. Each neighbour in the same area places an order of their own with together: code, at the normal delivery charge. When it closes, one delivery charge is split over all homes and each gets the difference back the way they paid. While one is open, this answers with the same one.",
      body: obj({ areaId: S, "minutes?": { type: "integer", enum: [30, 60, 120], default: 60 } }),
      status: 201,
      res: obj({ group: together }),
      errors: { 400: "bad_field", 403: "account_blocked", 409: "store_closed, together_too_late, zone_paused", 429: "too_many" },
    },
  },
  "/api/together/{code}": { get: { sum: "A shared order, for anyone with the link", tag: "Orders", res: obj({ group: together }), errors: { 404: "together_not_found" } } },
  "/api/together/{code}/close": { post: { sum: "The starter closes it before the time is over", tag: "Orders", auth: "customer", res: obj({ group: together }), errors: { 403: "forbidden", 404: "together_not_found" } } },
  "/api/lunch": {
    get: { sum: "Office group lunches I started or picked in, newest first", tag: "Orders", auth: "customer", res: obj({ lunches: list(lunch) }) },
    post: {
      sum: "Start an office group lunch at a restaurant",
      tag: "Orders",
      auth: "customer",
      about: "Share the link. Everyone picks their own dish, then the starter places one order for all of them and pays at the door. While one of theirs is on, this answers with that one.",
      body: obj({ shopId: S, areaId: S, "minutes?": { type: "integer", enum: [15, 30, 60, 120], default: 30 } }),
      status: 201,
      res: lunchRes,
      errors: { 400: "restaurants_only", 409: "shop_unavailable, shop_not_here, store_closed or lunch_too_late" },
    },
  },
  "/api/lunch/{code}": { get: { sum: "A group lunch, for anyone with the link", tag: "Orders", query: { areaId: d(S, "Where the starter wants it, for the right delivery charge") }, res: lunchRes, errors: { 404: "lunch_not_found" } } },
  "/api/lunch/{code}/picks": {
    put: { sum: "My dishes, in place of what I picked before", tag: "Orders", auth: "customer", body: obj({ items: d({ type: "object" }, "Like the cart: {\"1000001\": 1}"), "name?": d(S, "Needed when the profile has no name") }), res: lunchRes, errors: { 400: "name_needed, other_shop or too_many_items", 409: "lunch_closed, lunch_ordered, lunch_cancelled, lunch_full, lunch_too_big or out_of_stock" } },
    delete: { sum: "Take my dishes off, or for the starter anyone's", tag: "Orders", auth: "customer", query: { person: d(S, "picks[].id, starter only") }, res: lunchRes, errors: { 403: "forbidden", 409: "lunch_closed, lunch_ordered or lunch_cancelled" } },
  },
  "/api/lunch/{code}/more-time": { post: { sum: "The starter gives 15 more minutes", tag: "Orders", auth: "customer", res: lunchRes, errors: { 403: "forbidden", 409: "lunch_too_late, lunch_ordered or lunch_cancelled" } } },
  "/api/lunch/{code}/cancel": { post: { sum: "The starter calls it off", tag: "Orders", auth: "customer", res: lunchRes, errors: { 403: "forbidden", 409: "lunch_ordered or lunch_cancelled" } } },
  "/api/lunch/{code}/order": {
    post: { sum: "The starter orders everybody's dishes, cash on delivery", tag: "Orders", auth: "customer", body: obj({ "addressId?": d(S, "A saved address"), "address?": d(S, "Or an address in full"), "pincode?": S, "areaId?": S, "expectedTotal?": RS, "note?": S }), status: 201, res: lunchRes, errors: { 400: "bad_address, not_serviceable, empty_cart or cod_limit", 403: "forbidden", 409: "lunch_ordered, lunch_cancelled, price_changed, out_of_stock, store_closed or zone_paused" } },
  },
  "/api/orders/{id}": { get: { sum: "One order with live status", tag: "Orders", auth: "customer", res: orderRes, errors: { 404: "not_found" } } },
  "/api/orders/{id}/cancel": {
    post: {
      sum: "Cancel before packing starts",
      tag: "Orders",
      auth: "customer",
      about: "Money already paid goes to the Pakkinti wallet.",
      body: obj({ "reason?": S }),
      bodyOptional: true,
      res: orderRes,
      errors: { 404: "not_found", 409: "already_cancelled, cannot_cancel" },
    },
  },
  "/api/orders/{id}/replacements/{productId}": {
    post: {
      sum: "Approve or decline a replacement item",
      tag: "Orders",
      auth: "customer",
      about: "Answer while the order is being packed. Declined (or unanswered) replacements are refunded when the order is packed.",
      body: obj({ approve: B }),
      res: orderRes,
      errors: { 400: "bad_field", 404: "not_found", 409: "already_answered, order_closed" },
    },
  },
  "/api/orders/{id}/review": {
    get: { sum: "What can be rated in a delivered order, and the ratings already given", tag: "Orders", auth: "customer", res: obj({ review: ref("OrderReview") }), errors: { 404: "not_found", 409: "not_delivered" } },
    put: {
      sum: "Rate the items, the shop and the rider",
      tag: "Orders",
      auth: "customer",
      about: "Send only what the customer rated; the rest stays as it was. A customer has one rating per product and shop, so a new one replaces the old. text is up to 500 letters.",
      body: obj({ "products?": list(obj({ productId: I, stars, "text?": S })), "store?": obj({ stars, "text?": S }), "rider?": obj({ stars, "text?": S }) }),
      res: obj({ review: ref("OrderReview") }),
      errors: { 400: "bad_field, missing_field", 404: "not_found", 409: "not_delivered" },
    },
  },
  "/api/orders/{id}/receipt": {
    get: {
      sum: "The receipt as a PDF file",
      tag: "Orders",
      auth: "customer",
      about: "For delivered orders, and cancelled ones with a refund. Needs the login, or the token of a link made with POST.",
      query: { lang, token: S },
      res: { type: "string", format: "binary" },
      resType: "application/pdf",
      errors: { 401: "unauthorized, link_expired", 404: "not_found", 409: "not_ready" },
    },
    post: {
      sum: "A link to the receipt that opens without a login",
      tag: "Orders",
      auth: "customer",
      about: "For opening it in the phone's browser. The link works for 10 minutes.",
      query: { lang },
      res: obj({ url: d(S, "Path on this server"), expiresIn: d(I, "Seconds") }),
      errors: { 404: "not_found", 409: "not_ready" },
    },
  },
  "/api/orders/{id}/receipt/email": {
    get: {
      sum: "Can the receipt be emailed, and to which address",
      tag: "Orders",
      auth: "customer",
      res: obj({ on: d(B, "False while the site can't send emails: hide the button"), email: orNull(S) }),
      errors: { 404: "not_found", 409: "not_ready" },
    },
    post: {
      sum: "Email the receipt",
      tag: "Orders",
      auth: "customer",
      about: "The address is saved in the profile. Customers with an email get the receipt of every delivered order by themselves.",
      query: { lang },
      body: obj({ "email?": d(S, "Blank = the one in the profile") }),
      res: obj({ sent: B, email: S }),
      errors: { 400: "bad_email", 404: "not_found", 409: "not_ready", 429: "too_many", 501: "email_off", 502: "email_failed" },
    },
  },
  "/api/orders/{id}/issues": {
    post: {
      sum: "Report a problem with an item",
      tag: "Orders",
      auth: "customer",
      about: "Within 48 hours of delivery.",
      body: obj({ productId: I, "qty?": I, kind: oneOf("missing", "damaged", "wrong", "expired"), "note?": S, "photos?": sentPhotos, "photo?": d(B, "Older apps: only says there is a photo") }),
      status: 201,
      res: obj({ issue: ref("Issue"), order: ref("Order") }),
      errors: { 400: "bad_field", 404: "not_found", 409: "not_delivered, too_late, already_reported" },
    },
  },

  "/api/payments": {
    post: {
      sum: "Start a real online payment",
      tag: "Payments",
      auth: "customer",
      about: "Only when payments.online is true in /api/app/config. Open payUrl in the phone's browser (UPI apps need a real browser, not a web view). Then ask GET /api/payments/{id} every few seconds, and when the app comes back to the front, until the status is done, wallet or failed. The order is placed by the server once the money has come: don't send POST /api/orders as well.",
      body: obj({ purpose: oneOf("order", "wallet", "khata"), "order?": d({ type: "object", additionalProperties: true }, "For purpose order: the body of POST /api/orders, without payment. Send expectedTotal too"), "amount?": d(RS, "For wallet and khata") }),
      status: 201,
      res: obj({ payment: ref("Payment") }),
      errors: { 400: "bad_field, nothing_to_pay, online_not_here, wallet_full, too_much, and the 400 errors of POST /api/orders", 409: "nothing_due, and the 409 errors of POST /api/orders", 429: "too_many", 501: "payments_not_ready", 502: "payment_unavailable" },
    },
  },
  "/api/payments/{id}": {
    get: { sum: "How a payment stands", tag: "Payments", about: "Asks the payment company first. Needs no login: the id is secret.", res: obj({ payment: ref("Payment") }), errors: { 404: "not_found", 502: "payment_unavailable" } },
  },

  "/api/promotions": { get: { sum: "Featured products and the referral offer", tag: "Shop", res: promotions } },
  "/api/boxes": { get: { sum: "Ready boxes (kids, gym, diet, ration) and Kids corner's picture lists", tag: "Shop", res: boxes } },
  "/api/me/referral": {
    get: { sum: "The customer's invite code and how their friends are doing", tag: "Account", auth: "customer", res: referral },
    post: {
      sum: "Use a friend's invite code",
      tag: "Account",
      auth: "customer",
      about: "For new customers, before their first order. Both get their reward in the wallet when that order is delivered.",
      body: obj({ code: S }),
      status: 201,
      res: referral,
      errors: { 404: "bad_code", 409: "referrals_off, own_code, already_used, not_new, code_full" },
    },
  },
  "/api/me/gym": {
    get: { sum: "The customer's gym and its group price", tag: "Account", auth: "customer", res: gymPrice },
    post: { sum: "Join a gym with its code", tag: "Account", auth: "customer", body: obj({ code: S }), status: 201, res: gymPrice, errors: { 404: "bad_code", 409: "gym_off", 429: "login_locked" } },
    delete: { sum: "Leave the gym", tag: "Account", auth: "customer", res: gymPrice },
  },
  "/api/me/wallet": { get: { sum: "Pakkinti wallet balance and history", tag: "Wallet and khata", auth: "customer", res: ref("Wallet") } },
  "/api/me/wallet/topup": {
    post: { sum: "Add money to the Pakkinti wallet", tag: "Wallet and khata", auth: "customer", body: obj({ amount: { ...RS, minimum: 10, maximum: 10000 }, "method?": oneOf("UPI", "Card", "Netbanking") }), res: ref("Wallet"), errors: { 400: "bad_field, wallet_full" } },
  },
  "/api/me/khata": {
    get: { sum: "The customer's khata (credit book)", tag: "Wallet and khata", auth: "customer", res: khataRes },
    post: { sum: "Ask for a khata", tag: "Wallet and khata", auth: "customer", about: "Regular customers are approved at once; others wait for the store.", body: obj({ "name?": S }), status: 201, res: khataRes, errors: { 400: "missing_field", 409: "khata_exists" } },
  },
  "/api/me/khata/pay": {
    post: { sum: "Pay money due on the khata", tag: "Wallet and khata", auth: "customer", body: obj({ amount: RS, "method?": oneOf("UPI") }), res: khataRes, errors: { 400: "bad_field, too_much", 409: "nothing_due" } },
  },
  "/api/repeats/options": {
    get: {
      sum: "What can come every day",
      tag: "Daily deliveries",
      query: { areaId: S },
      res: obj({
        firstDay: d(S, "The first day that can still be ordered"),
        cutoffHour: d(I, "The evening before, until this hour, a day can be changed or skipped"),
        windows: list(S),
        meals: list(obj({ meal: oneOf("lunch", "dinner"), window: S })),
        daily: list(obj({ id: I, name: S, unit: S, icon: S, price: RS })),
        tiffins: list(obj({ shop: obj({ id: S, name: S, "logo?": S, icon: S, "rating?": orNull(N), "ratingCount?": I }), items: d(list({ type: "object" }), "Like the items of /api/shops/{id}, with tiffin: [lunch, dinner]") })),
      }),
    },
  },
  "/api/me/repeats": {
    get: { sum: "My daily deliveries and tiffins", tag: "Daily deliveries", auth: "customer", res: obj({ repeats: list(REPEAT) }) },
    post: {
      sum: "Start one",
      tag: "Daily deliveries",
      about: "Nothing is paid in advance. Every evening after 8 PM an ordinary order is made for the next day, paid at the door. Skipped and paused days have no order.",
      auth: "customer",
      body: REPEAT_BODY,
      res: obj({ repeat: REPEAT }),
      status: 201,
      errors: { 400: "bad_window, bad_date, bad_address, not_serviceable, cod_limit", 409: "price_changed, not_a_tiffin, shop_not_here, store_closed, too_late, too_many" },
    },
  },
  "/api/me/repeats/quote": { post: { sum: "What one day costs", tag: "Daily deliveries", about: "For a change send its id too; then only the changed fields are needed.", auth: "customer", body: REPEAT_BODY, res: obj({ bill: DAY_BILL }) } },
  "/api/me/repeats/{id}": {
    patch: {
      sum: "Change, pause or start again",
      tag: "Daily deliveries",
      about: "Send any field of a new one, or {pause: {from?, until?}} to pause (until = the day it starts again), or {pause: null} to start again.",
      auth: "customer",
      body: obj({ "pause?": orNull(obj({ "from?": S, "until?": S })), "items?": map(I), "window?": S, "weekdays?": list(I), "from?": S, "until?": orNull(S), "addressId?": S, "address?": { type: "object" }, "note?": S, "expectedTotal?": RS }),
      res: obj({ repeat: REPEAT }),
      errors: { 404: "not_found", 409: "price_changed, too_late" },
    },
    delete: { sum: "Stop it for good", tag: "Daily deliveries", about: "An order already made for tomorrow stays; cancel it like any order.", auth: "customer", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/me/repeats/{id}/days/{date}": {
    put: {
      sum: "Skip a day, or take that back",
      tag: "Daily deliveries",
      about: "Once the order of that day is made, skipping cancels it, while the store hasn't started on it.",
      auth: "customer",
      body: obj({ skip: B }),
      res: obj({ repeat: REPEAT }),
      errors: { 409: "too_late, try_again" },
    },
  },
  "/api/cron/repeats": {
    get: { sum: "Make the orders of daily deliveries that are due", tag: "Daily deliveries", about: "Called by Vercel's timer. Safe to call at any time.", res: obj({ made: I, failed: I, left: I }), errors: { 429: "too_many" } },
  },
  "/api/owner/coming": { get: { sum: "Daily deliveries and tiffins of the coming week", tag: "Daily deliveries", auth: "owner", res: obj({ days: COMING }) } },
  "/api/owner/coming/{date}": { put: { sum: "Don't deliver them on a day", tag: "Daily deliveries", about: "The customers are told and pay nothing.", auth: "owner", body: obj({ off: B }), res: obj({ days: COMING }), errors: { 400: "bad_date" } } },
  "/api/admin/coming": { get: { sum: "A store's daily deliveries and tiffins of the coming week", tag: "Daily deliveries", auth: "admin", query: { storeId: S }, res: ADMIN_COMING } },
  "/api/admin/coming/{date}": { put: { sum: "Don't deliver them on a day", tag: "Daily deliveries", auth: "admin", body: obj({ off: B, "storeId?": S }), res: ADMIN_COMING, errors: { 400: "bad_date" } } },
  "/api/rider/coming": { get: { sum: "How many daily deliveries come in the next week, by time and village", tag: "Daily deliveries", auth: "rider", res: obj({ days: COMING }) } },
  "/api/me/regular-list": {
    get: { sum: "The monthly shopping list", tag: "Account", auth: "customer", res: obj({ list: ref("RegularList") }) },
    put: {
      sum: "Save the monthly shopping list",
      tag: "Account",
      auth: "customer",
      body: obj({ "items?": d(map(I), "Replaces the whole list"), "addedToCart?": d(B, "true when the list was just added to the cart") }),
      res: obj({ list: ref("RegularList") }),
      errors: { 400: "bad_field, too_many_items" },
    },
  },
  "/api/me/running-low": {
    get: {
      sum: "Things this customer buys regularly that are about to run out",
      tag: "Account",
      auth: "customer",
      about: "Worked out from their own past orders, once an item was bought on three different days. product is null when the shop has none now.",
      query: { areaId: S },
      res: ref("RunningLow"),
    },
    patch: {
      sum: "Switch the reminders on or off, or answer one of them",
      tag: "Account",
      auth: "customer",
      body: obj({ "on?": B, "alerts?": d(B, "true: also send messages to the inbox and phone"), "later?": d(S, "key of an item to ask about again in a week"), "never?": d(S, "key of an item never to ask about"), "again?": d(S, "key of a never item to ask about again") }),
      res: ref("RunningLow"),
      errors: { 400: "bad_field", 404: "not_found" },
    },
  },
  "/api/family": {
    get: { sum: "The family account, or null", tag: "Family", auth: "customer", res: obj({ family: { type: "object", nullable: true, allOf: [ref("Family")] } }) },
    post: { sum: "Start a family account", tag: "Family", auth: "customer", body: obj({ name: S, "myName?": S, "members?": list(ref("FamilyMemberInput")) }), status: 201, res: familyRes, errors: { 400: "bad_field, too_many_members", 409: "already_in_family" } },
    patch: {
      sum: "Change the family name, home address or code",
      tag: "Family",
      auth: "customer",
      about: "Owner only.",
      body: obj({ "name?": S, "homeAddress?": { type: "object", nullable: true, allOf: [ref("AddressInput")] }, "newCode?": d(B, "true makes a new invite code; the old one stops working") }),
      res: familyRes,
      errors: { 400: "bad_field", 403: "owner_only", 404: "no_family" },
    },
  },
  "/api/family/join": { post: { sum: "Join a family with its code", tag: "Family", auth: "customer", about: "The owner must have added this phone number first.", body: obj({ code: S }), res: familyRes, errors: { 404: "bad_code", 409: "already_in_family" } } },
  "/api/family/leave": {
    post: { sum: "Leave the family", tag: "Family", auth: "customer", about: "When the owner leaves, the family account is deleted.", res: obj({ family: { type: "object", nullable: true } }), errors: { 404: "no_family" } },
  },
  "/api/family/members": {
    post: { sum: "Add a family member", tag: "Family", auth: "customer", about: "Owner only.", body: ref("FamilyMemberInput"), status: 201, res: familyRes, errors: { 400: "bad_field, too_many_members", 403: "owner_only", 404: "no_family" } },
  },
  "/api/family/members/{id}": {
    patch: { sum: "Change a family member", tag: "Family", auth: "customer", about: "Owner only.", body: partial("FamilyMemberInput"), res: familyRes, errors: { 400: "bad_field", 403: "owner_only", 404: "not_found, no_family", 409: "member_joined" } },
    delete: { sum: "Remove a family member", tag: "Family", auth: "customer", about: "Owner only.", res: familyRes, errors: { 400: "is_owner", 403: "owner_only", 404: "not_found, no_family" } },
  },
  "/api/family/orders": {
    get: { sum: "The family's orders", tag: "Family", auth: "customer", about: "The owner sees everyone's, members see their own.", query: { limit: { type: "integer", minimum: 1, maximum: 100, default: 30 } }, res: obj({ orders: list(ref("Order")) }), errors: { 404: "no_family" } },
  },

  "/api/admin/khata": { get: { sum: "Every khata, requests first", tag: "Store team", auth: "admin", res: obj({ khatas: list(ref("KhataForStore")) }) } },
  "/api/admin/khata/{userId}": {
    patch: {
      sum: "Approve, pause or close a khata, or change its limit",
      tag: "Store team",
      auth: "admin",
      body: obj({ "action?": oneOf("approve", "pause", "resume", "close"), "limit?": RS }),
      res: obj({ khata: ref("KhataForStore") }),
      errors: { 400: "missing_field, bad_field", 404: "not_found", 409: "bad_status" },
    },
  },
  "/api/admin/khata/{userId}/payments": {
    post: { sum: "Record cash paid at the store", tag: "Store team", auth: "admin", body: obj({ amount: RS }), status: 201, res: obj({ khata: ref("KhataForStore") }), errors: { 400: "bad_field, too_much", 404: "not_found", 409: "nothing_due" } },
  },

  "/api/admin/login": { post: { sum: "Store admin login", tag: "Store team", body: obj({ email: S, password: S }), res: ref("StaffLogin"), errors: { 401: "bad_login", 429: "login_locked" } } },
  "/api/staff/login": { post: { sum: "Packer login", tag: "Store team", body: obj({ staffId: S, pin: S }), res: ref("StaffLogin"), errors: { 401: "bad_login", 429: "login_locked" } } },
  "/api/admin/logout": { post: { sum: "Log out of the store panel", tag: "Store team", res: okBody } },
  "/api/admin/me": { get: { sum: "Which team member is logged in", tag: "Store team", res: obj({ staff: { type: "object", nullable: true, allOf: [ref("Staff")] } }) } },
  "/api/admin/orders": {
    get: {
      sum: "Every customer's orders",
      tag: "Store team",
      auth: "staff",
      query: { status: oneOf("open", ...STORE_STATUSES), since: MS, storeId: d(S, "One store's orders: main or ST01..."), ...paged },
      res: obj({ orders: list(ref("Order")), total: I }),
      errors: { 400: "bad_status" },
    },
  },
  "/api/admin/orders/{id}": { get: { sum: "One order", tag: "Store team", auth: "staff", res: orderRes, errors: { 404: "not_found" } } },
  "/api/admin/orders/{id}/status": { post: setStatus },
  "/api/staff/orders/{id}/status": { post: { ...setStatus, about: "Same as /api/admin/orders/{id}/status." } },
  "/api/admin/orders/{id}/issues/{issueId}": {
    post: {
      sum: "Approve or decline a refund request",
      tag: "Store team",
      auth: "admin",
      body: obj({ action: oneOf("approve", "decline"), "amount?": d(RS, "Refund less than was asked") }),
      res: orderRes,
      errors: { 400: "bad_field", 404: "not_found", 409: "already_answered" },
    },
  },
  "/api/admin/orders/{id}/cancel": {
    post: { sum: "Store cancels an order", tag: "Store team", auth: "admin", body: obj({ "reason?": S }), bodyOptional: true, res: orderRes, errors: { 404: "not_found", 409: "cannot_cancel" } },
  },
  "/api/admin/products": {
    get: { sum: "Products with stock", tag: "Store team", auth: "staff", query: { q: S, category: S, lowStock: oneOf("1"), ...page }, res: obj({ items: list(ref("Product")), total: I, ...page }) },
    post: { sum: "Add a product", tag: "Store team", auth: "admin", body: ref("ProductInput"), status: 201, res: productRes, errors: { 400: "missing_field, bad_field, price_over_mrp" } },
  },
  "/api/admin/products/{id}": {
    patch: { sum: "Change a product", tag: "Store team", auth: "admin", body: partial("ProductInput"), res: productRes, errors: { 400: "bad_field, price_over_mrp", 404: "not_found" } },
    delete: { sum: "Remove a product from the shop", tag: "Store team", auth: "admin", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/admin/products/{id}/stock": {
    put: { sum: "Set the units on the shelf", tag: "Store team", auth: "staff", body: obj({ qty: I }), res: obj({ productId: I, stock: I }), errors: { 400: "bad_field", 404: "not_found" } },
  },
  "/api/admin/categories": {
    post: { sum: "Add a category", tag: "Store team", auth: "admin", body: obj({ name: S, "icon?": S, "subcategories?": list(S) }), status: 201, res: obj({ category: ref("Category") }), errors: { 409: "exists" } },
  },
  "/api/admin/categories/{slug}/subcategories": {
    post: { sum: "Add a sub-category", tag: "Store team", auth: "admin", body: obj({ name: S }), status: 201, res: obj({ category: ref("Category") }), errors: { 404: "not_found", 409: "exists" } },
  },
  "/api/admin/catalog": {
    get: { sum: "All catalogue changes", tag: "Store team", auth: "admin", res: obj({ catalog: ref("CatalogChanges") }) },
    put: { sum: "Replace all catalogue changes", tag: "Store team", auth: "admin", about: "Used by the web admin panel.", body: ref("CatalogChanges"), res: obj({ catalog: ref("CatalogChanges") }), errors: { 400: "bad_catalog", 413: "too_big" } },
  },
  "/api/mandi": {
    get: { sum: "Wholesale vegetable rates the store typed, today and yesterday (rupees per kg)", tag: "Shop", res: obj({ day: S, days: { type: "object", additionalProperties: { type: "object", additionalProperties: N } } }) },
  },
  "/api/admin/mandi": {
    patch: { sum: "Type today's wholesale rates; null clears one", tag: "Store team", auth: "admin", body: obj({ rates: { type: "object" } }), res: obj({ day: S, days: { type: "object" } }), errors: { 400: "bad_field" } },
  },
  "/api/admin/settings": {
    get: { sum: "Store hours, fees, zones and phone numbers", tag: "Store team", auth: "admin", res: obj({ settings: ref("StoreSettings") }) },
    patch: { sum: "Change store settings", tag: "Store team", auth: "admin", body: partial("StoreSettings"), res: obj({ settings: ref("StoreSettings") }), errors: { 400: "bad_field" } },
  },
  "/api/admin/customers": {
    get: {
      sum: "Customers with what they spent, over all shops",
      tag: "Store team",
      auth: "admin",
      about: "The groups are the same as in /api/owner/customers.",
      query: { q: d(S, "Phone, name or note"), group: oneOf(...CUSTOMER_GROUPS), sort: oneOf(...CUSTOMER_SORTS), ...paged },
      res: obj({
        customers: list(obj({ id: S, name: orNull(S), phone: S, createdAt: MS, orders: I, spent: RS, lastOrderAt: orNull(MS), khataDue: RS, groups: customerGroups, note: orNull(S), blocked: B })),
        total: I,
        counts: map(I),
      }),
      errors: { 400: "bad_field" },
    },
  },
  "/api/admin/customers/{id}": {
    get: { sum: "One customer: addresses, totals, khata, note, orders and ratings", tag: "Store team", auth: "admin", res: adminCustomer, errors: { 404: "not_found" } },
    patch: {
      sum: "Save a note about a customer, or stop them from ordering",
      tag: "Store team",
      auth: "admin",
      about: "A blocked customer can still log in and see old orders. The reason is only for the store team.",
      body: obj({ "note?": S, "blocked?": B, "reason?": d(S, "Needed with blocked: true") }),
      res: adminCustomer,
      errors: { 400: "bad_field, missing_field", 404: "not_found" },
    },
  },
  "/api/admin/coupons": {
    get: { sum: "Every coupon with how often it was used", tag: "Store team", auth: "admin", res: obj({ coupons: list(ref("AdminCoupon")) }) },
    post: { sum: "Make a coupon", tag: "Store team", auth: "admin", about: "Title and description are written from the rules.", body: obj({ code: d(S, "3 to 15 letters and numbers"), ...couponRules }), status: 201, res: obj({ coupon: ref("AdminCoupon") }), errors: { 400: "bad_field, missing_field", 409: "exists, too_many" } },
  },
  "/api/admin/coupons/{code}": {
    patch: { sum: "Change a coupon, or switch it on or off", tag: "Store team", auth: "admin", about: "null clears a date or limit.", body: obj(Object.fromEntries(Object.entries(couponRules).map(([k, v]) => [k.endsWith("?") ? k : `${k}?`, v]))), res: obj({ coupon: ref("AdminCoupon") }), errors: { 400: "bad_field", 404: "not_found" } },
    delete: { sum: "Delete a coupon", tag: "Store team", auth: "admin", about: "Orders that used it keep their discount.", res: okBody, errors: { 404: "not_found" } },
  },
  "/api/admin/reviews": {
    get: { sum: "All ratings, newest first", tag: "Store team", auth: "admin", query: reviewQuery, res: reviewsRes, errors: { 400: "bad_field" } },
  },
  "/api/admin/reviews/{id}": {
    patch: { sum: "Hide or show a comment", tag: "Store team", auth: "admin", about: "The stars always count.", body: obj({ hidden: B }), res: obj({ review: ref("Review") }), errors: { 400: "bad_field", 404: "not_found" } },
  },
  "/api/staff/orders/{id}/packing": {
    put: {
      sum: "Save picking details and offer replacements",
      tag: "Store team",
      auth: "staff",
      about:
        "lines: { [productId]: { picked, missing?, sub?: { productId, qty, status? } } }. A new replacement waits for the customer; send status \"rejected\" for an unanswered one after 90 s. Refunds are settled once, when the order is marked packed (order.packRefund).",
      body: obj({ lines: map(obj({ picked: I, "missing?": I, "sub?": obj({ productId: I, qty: I, "status?": oneOf("rejected") }) })), "bags?": I }),
      res: obj({ order: ref("Order") }),
      errors: { 400: "bad_lines", 404: "not_found", 409: "order_closed" },
    },
  },
  "/api/admin/counter-bills": {
    get: { sum: "Walk-in counter bills, newest first", tag: "Store team", auth: "admin", query: { since: MS, until: MS, limit: { type: "integer", minimum: 1, maximum: 1000, default: 100 } }, res: obj({ bills: list(obj({})) }) },
    post: {
      sum: "Bill a walk-in sale",
      tag: "Store team",
      auth: "admin",
      about: "Prices come from the catalogue; the units come off the shelf stock. Bill numbers are B-0001, B-0002…",
      body: obj({ lines: list(obj({ productId: I, qty: I })), "discount?": RS, payment: oneOf("Cash", "UPI", "Card"), "customer?": S }),
      status: 201,
      res: obj({ bill: obj({ id: S, at: MS, lines: list(obj({ productId: I, name: S, unit: S, price: RS, mrp: RS, qty: I })), subtotal: RS, discount: RS, total: RS, saved: RS, payment: S, cashier: S }) }),
      errors: { 400: "empty_bill, unknown_product, bad_payment" },
    },
  },
  "/api/admin/reports/range": {
    get: {
      sum: "Detailed report for a range of days (India time)",
      tag: "Store team",
      auth: "admin",
      query: { from: d(S, "YYYY-MM-DD, default 6 days before to"), to: d(S, "YYYY-MM-DD, default today") },
      res: obj({
        range: obj({ from: S, to: S, days: I }),
        people,
        customers: obj({ new: I, ordered: I, firstTime: I }),
        sales: obj({ total: RS, online: RS, counter: RS, counterBills: I, orders: I, delivered: I, open: I, cancelled: I, average: RS, before: obj({ total: RS, orders: I }) }),
        money: map(RS),
        problems: obj({ reported: I, waiting: I }),
        minutesToDeliver: orNull(I),
        byDay: list(obj({ day: S, orders: I, cancelled: I, online: RS, counter: RS, newCustomers: I })),
        byStore: list(obj({ id: S, name: S, local: B, orders: I, cancelled: I, sales: RS, platformFees: RS })),
        byArea: list(obj({ id: S, name: S, orders: I, sales: RS })),
        byPayment: list(obj({ payment: S, count: I, amount: RS })),
        byRider: list(obj({ id: S, name: S, deliveries: I })),
        cancelReasons: list(obj({ reason: S, by: oneOf("customer", "store"), count: I })),
        products: list(obj({ name: S, unit: S, qty: I, amount: RS })),
      }),
      errors: { 400: "bad_date" },
    },
  },
  "/api/admin/promotions": {
    get: { sum: "Featured products, the referral offer and how it is doing", tag: "Store team", auth: "admin", res: obj({ ...adminPromotions, referrals: obj({ total: I, rewarded: I, paid: RS, latest: list(obj({})) }) }) },
    patch: {
      sum: "Change featured products or the referral offer",
      tag: "Store team",
      auth: "admin",
      body: obj({ "featured?": obj({ "title?": S, "titleTe?": S, "ids?": list(I) }), "referral?": obj({ "on?": B, "referrerReward?": RS, "friendReward?": RS, "minOrder?": RS }) }),
      res: obj(adminPromotions),
      errors: { 400: "bad_field, too_many, unknown_product, no_reward" },
    },
  },
  "/api/admin/gyms": {
    get: { sum: "Gym partners and the group price", tag: "Store team", auth: "admin", res: adminGyms },
    post: { sum: "Add a gym", tag: "Store team", auth: "admin", body: obj({ name: S, code: d(S, "4 to 15 letters and numbers; can't be changed later") }), status: 201, res: adminGyms, errors: { 400: "bad_field, missing_field", 409: "exists, too_many" } },
    patch: { sum: "Change the group price, or switch it on or off", tag: "Store team", auth: "admin", body: obj({ "on?": B, "percent?": I, "maxDiscount?": RS, "minOrder?": RS }), res: adminGyms, errors: { 400: "bad_field, no_amount" } },
  },
  "/api/admin/gyms/{id}": {
    patch: { sum: "Rename a gym, or stop its group price", tag: "Store team", auth: "admin", body: obj({ "name?": S, "active?": B }), res: adminGyms, errors: { 400: "bad_field", 404: "not_found" } },
    delete: { sum: "Remove a gym and its members", tag: "Store team", auth: "admin", res: adminGyms, errors: { 404: "not_found" } },
  },
  "/api/admin/boxes": {
    get: { sum: "All ready boxes and Kids corner's picture lists", tag: "Store team", auth: "admin", res: obj(adminBoxes) },
    patch: {
      sum: "Replace the boxes of one kind, or the picture lists",
      tag: "Store team",
      auth: "admin",
      about: "boxes replaces every box of that kind, in this order. Leave id out for a new box.",
      body: obj({ "kind?": oneOf("kids", "gym", "diet", "ration"), "boxes?": list(obj({ "id?": S, name: S, "nameTe?": S, "icon?": S, on: B, items: list(obj({ id: I, qty: I })) })), "kidsLists?": obj({ "snacks?": list(I), "stationery?": list(I) }) }),
      res: obj(adminBoxes),
      errors: { 400: "missing_field, bad_field, empty_box, too_many, unknown_product" },
    },
  },
  "/api/admin/messages": {
    get: { sum: "Messages sent to all customers", tag: "Store team", auth: "admin", res: obj({ audience, sent: list(obj({ at: MS, by: S, ...message, customers: I, phones: I, state: oneOf("sending", "sent", "failed") })) }) },
    post: {
      sum: "Send a message to every customer, after a preview",
      tag: "Store team",
      auth: "admin",
      about: "Can't be taken back. Send the number of customers the preview showed; a new number answers 409.",
      body: obj({ ...message, customers: I, key: d(S, "Made once per message, so it can't go out twice") }),
      status: 201,
      res: obj({ customers: I, devices: I, push: oneOf("firebase", "dummy") }),
      errors: { 400: "missing_field, bad_field", 409: "audience_changed, already_sent, no_customers" },
    },
  },
  "/api/admin/messages/preview": { post: { sum: "Check a message and see who would get it (sends nothing)", tag: "Store team", auth: "admin", body: obj(message), res: obj({ message: obj(message), audience }), errors: { 400: "missing_field, bad_field" } } },
  "/api/admin/reports/sales": {
    get: {
      sum: "One day's sales (India time)",
      tag: "Store team",
      auth: "admin",
      query: { date: d(S, "YYYY-MM-DD, default today") },
      res: obj({
        date: S,
        online: obj({ orders: I, cancelled: I, total: RS, deliveryAndHandling: RS, platformFees: RS, platformFeesByShop: list(obj({ id: S, name: S, orders: I, amount: RS })), refundsAtPacking: RS }),
        counter: obj({ bills: I, total: RS, discounts: RS }),
        total: RS,
        byPayment: map(RS),
        items: list(obj({ productId: I, name: S, unit: S, qty: I, amount: RS })),
        orders: list(ref("Order")),
        counterBills: list(obj({})),
      }),
      errors: { 400: "bad_date" },
    },
  },
  "/api/admin/dashboard": {
    get: {
      sum: "Today's sales, open orders and low stock",
      tag: "Store team",
      auth: "admin",
      res: obj({
        today: obj({ orders: I, revenue: RS, cancelled: I, averageOrder: RS, byStatus: map(I) }),
        openOrders: obj({ total: I, latest: list(ref("Order")) }),
        lowStock: obj({ total: I, items: list(obj({ productId: I, name: S, unit: S, stock: I })) }),
        customers: I,
        people,
      }),
    },
  },
  "/api/problems": {
    post: { sum: "Report a page that broke in the browser", tag: "App", body: obj({ place: d(S, "The page, such as /cart"), message: S }), res: obj({ ok: B }), errors: { 429: "too_many" } },
  },
  "/api/admin/problems": {
    get: { sum: "What went wrong on the site lately, newest first", tag: "Store team", auth: "admin", res: obj({ problems: list(PROBLEM) }) },
    post: { sum: "Mark a problem as solved, or all of them without an id", tag: "Store team", auth: "admin", body: obj({ "id?": S }), res: obj({ problems: list(PROBLEM) }) },
  },
  "/api/admin/backup": {
    get: { sum: "Are nightly backups on, and when did the last one arrive safely?", tag: "Store team", auth: "admin", res: BACKUP },
    post: { sum: "Make a new backup key (older ones stop working)", tag: "Store team", auth: "admin", res: obj({ key: S, site: S }), errors: { 409: "no_database, own_password_first" } },
    delete: { sum: "Stop backups: the key stops working", tag: "Store team", auth: "admin", res: BACKUP },
  },
  "/api/backup": {
    get: {
      sum: "The whole database as a gzipped file",
      tag: "Store team",
      about: "Only for the backup script in the shop's Google Drive, with `Authorization: Bearer <backup key>`.",
      query: { photosAfter: d(S, "Send it to get the photos instead, starting after this place; empty = from the first") },
      res: d(S, "Gzip file, one JSON object per line"),
      errors: { 401: "bad_key" },
    },
  },
  "/api/backup/confirm": {
    post: {
      sum: "The backup file was saved; check that it is complete",
      tag: "Store team",
      about: "With `Authorization: Bearer <backup key>`.",
      body: obj({ sha256: S }),
      res: obj({ ok: B, rows: I, "next?": d(S, "photosAfter for the next photos"), "more?": B }),
      errors: { 401: "bad_key", 409: "not_the_same" },
    },
  },
  "/api/admin/areas": {
    get: { sum: "Every delivery area, with its fee and whether it is paused", tag: "Store team", auth: "admin", res: obj({ mandals: list(S), areas: list(obj({ ...town, added: d(B, "Added by the admin: only these can be changed or removed"), paused: B, fee: RS })) }) },
    post: {
      sum: "Add a town or village to deliver to",
      tag: "Store team",
      auth: "admin",
      about: "Customers can pick it and order there at once, unless paused is true. lat and lng are the middle of the town.",
      body: obj({ name: S, "city?": d(S, "Mandal; the name when left out"), "cityTe?": S, pincode: S, etaMinutes: I, lat: N, lng: N, "radiusKm?": I, "villages?": list(list(S)), "villagesOnly?": d(B, "Deliver only to the villages listed, not the whole pincode"), "fee?": RS, "paused?": B }),
      status: 201,
      res: obj({ area: obj(town) }),
      errors: { 400: "missing_field, bad_field, bad_pincode, bad_location", 409: "exists, too_many" },
    },
  },
  "/api/admin/areas/{id}": {
    patch: {
      sum: "Change a town the admin added",
      tag: "Store team",
      auth: "admin",
      body: obj({ "name?": S, "city?": S, "cityTe?": S, "pincode?": S, "etaMinutes?": I, "lat?": N, "lng?": N, "radiusKm?": I, "villages?": list(list(S)), "villagesOnly?": B, "fee?": RS, "paused?": B }),
      res: obj({ area: obj(town) }),
      errors: { 400: "bad_field, bad_pincode, bad_location", 404: "not_found", 409: "exists" },
    },
    delete: { sum: "Remove a town the admin added", tag: "Store team", auth: "admin", res: obj({ ok: B }), errors: { 404: "not_found", 409: "in_use: a store still delivers there" } },
  },
  "/api/admin/changes": {
    get: {
      sum: "Log of price and setting changes",
      tag: "Store team",
      auth: "admin",
      query: { kind: oneOf(...CHANGE_KINDS), q: d(S, "Part of the product, setting or person's name"), after: d(S, "next from the page before"), limit: I },
      res: obj({
        changes: list(obj({ id: S, at: MS, by: obj({ role: oneOf("admin", "owner", "packer", "system"), id: S, name: S }), kind: oneOf(...CHANGE_KINDS), what: S, "ref?": S, "storeId?": S, fields: list(obj({ field: S, from: orNull({}), to: orNull({}) })) })),
        next: orNull(S),
      }),
    },
  },
  "/api/admin/notifications": {
    post: {
      sum: "Send an offer to every customer",
      tag: "Store team",
      auth: "admin",
      about: "Goes to every customer's inbox, and as a push to phones that agreed to offers. Can't be taken back.",
      body: obj({ title: { ...S, maxLength: 80 }, body: { ...S, maxLength: 300 }, "titleTe?": d({ ...S, maxLength: 80 }, "Telugu"), "bodyTe?": d({ ...S, maxLength: 300 }, "Telugu") }),
      status: 201,
      res: obj({ customers: I, devices: I, push: oneOf("firebase", "dummy") }),
      errors: { 400: "missing_field, bad_field" },
    },
  },
};

export function openApiSpec() {
  return {
    openapi: "3.0.3",
    info: {
      title: "Pakkinti Basket API",
      version: "1.0.0",
      description:
        'Grocery delivery API for the Pakkinti Basket website and the iOS and Android apps.\n\nErrors always look like {"error": {"code": "otp_wrong", "message": "..."}}: check code in the app, show message to the user. Prices are whole rupees and times are milliseconds since 1970.',
    },
    servers: [{ url: SITE_URL }],
    tags: ["App", "Login", "Account", "Notifications", "Shop", "Orders", "Payments", "Wallet and khata", "Family", "Rider app", "Store team", "Stores", "Store owner", "Registration"].map((name) => ({ name })),
    paths: Object.fromEntries(
      Object.entries(endpoints).map(([path, ops]) => [path, Object.fromEntries(Object.entries(ops).map(([m, o]) => [m, operation(m, path, o)]))]),
    ),
    components: {
      securitySchemes: {
        customerToken: { type: "http", scheme: "bearer", description: "token from POST /api/auth/verify-otp" },
        staffToken: { type: "http", scheme: "bearer", description: "token from POST /api/admin/login or /api/staff/login" },
        riderToken: { type: "http", scheme: "bearer", description: "token from POST /api/rider/login" },
        applicantToken: { type: "http", scheme: "bearer", description: "token from POST /api/partner/register or /login" },
        ownerToken: { type: "http", scheme: "bearer", description: "token from POST /api/owner/login" },
      },
      schemas,
    },
  };
}
