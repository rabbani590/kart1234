// Placing, listing and cancelling orders. Prices, fees, coupons and stock are always
// worked out here on the server; the app's own numbers are only compared, never trusted.
import { productById } from "@/lib/api";
import { couponDiscount, couponError, findCoupon } from "@/lib/checkout/coupons";
import { COD_LIMIT } from "@/lib/checkout/payments";
import { canCancel, ORDER_STEPS, orderProgress, type Fee, type Order, type OrderLine, type Rider } from "@/lib/orders";
import { computeTotals } from "@/lib/pricing";
import { DEFAULT_SETTINGS, feesFor, storeState } from "@/lib/store-rules";
import type { Address } from "@/lib/types";
import { ApiError, int, str } from "./http";
import { areaById, areasForPincode } from "./catalog";
import { newId, read, write, type OrderRecord, type UserRecord } from "./db";

const PAYMENT_KINDS = ["upi", "card", "netbanking", "wallet", "cod", "khata"] as const;
type PaymentKind = (typeof PAYMENT_KINDS)[number];
const PAYMENT_LABELS: Record<PaymentKind, string> = {
  upi: "UPI",
  card: "Card",
  netbanking: "Net banking",
  wallet: "Wallet",
  cod: "Cash on delivery",
  khata: "Kart Khata · pay by month end",
};
const unpaid = (kind: string) => kind === "cod" || kind === "khata";

const RIDERS: Rider[] = [
  { name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" },
  { name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" },
  { name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" },
];

// ---------- Input parsing ----------

/** Accepts the app's cart shape {"12": 2} or a list [{productId: 12, qty: 2}]. */
export function parseItems(raw: unknown): Record<number, number> {
  const pairs: [unknown, unknown][] = Array.isArray(raw)
    ? raw.map((x) => [x?.productId ?? x?.id, x?.qty ?? x?.quantity])
    : raw && typeof raw === "object"
      ? Object.entries(raw)
      : [];
  if (!pairs.length) throw new ApiError(400, "empty_cart", "Your cart is empty.");
  if (pairs.length > 60) throw new ApiError(400, "too_many_items", "Too many different items in one order (max 60).");
  const items: Record<number, number> = {};
  const unknown: unknown[] = [];
  for (const [id, qty] of pairs) {
    const pid = Number(id);
    if (!Number.isInteger(pid) || !productById(pid)) {
      unknown.push(id);
      continue;
    }
    items[pid] = (items[pid] ?? 0) + int(qty, `Quantity of item ${pid}`, 1, 20);
  }
  if (unknown.length) throw new ApiError(400, "unknown_product", "Some items are no longer sold. Remove them and try again.", { productIds: unknown });
  return items;
}

function parseTip(v: unknown) {
  return int(v, "tip", 0, 500, 0);
}

/** Fees the server can't work out itself: the store admin's manual surge fee. */
function clientSurge(raw: unknown): Fee | null {
  if (!Array.isArray(raw)) return null;
  const f = raw.find((x) => x?.key === "surge");
  if (!f || typeof f.amount !== "number" || f.amount <= 0) return null;
  return { key: "surge", label: str(f.label ?? "Surge fee", "fee label", { max: 60 }), amount: Math.min(50, Math.round(f.amount)) };
}

// ---------- Bill ----------

export type Quote = ReturnType<typeof quote>;

export function quote(input: { items: Record<number, number>; coupon?: string; tip?: number; areaId?: string; fees?: unknown }, now = Date.now()) {
  const areaId = input.areaId && areaById(input.areaId) ? input.areaId : "vuyyuru";
  const recent = read((d) => d.orders.filter((o) => now - o.placedAt < 3600_000));
  let fees = feesFor(DEFAULT_SETTINGS, areaId, now, recent);
  const surge = clientSurge(input.fees);
  if (surge) fees = [...fees.filter((f) => f.key !== "busy"), surge];
  const t = computeTotals(input.items, fees);
  let couponCode: string | undefined;
  let discount = 0;
  if (input.coupon) {
    const c = findCoupon(input.coupon);
    if (!c) throw new ApiError(400, "bad_coupon", "That coupon code doesn't exist.");
    const err = couponError(c, t);
    if (err) throw new ApiError(400, "coupon_not_valid", err);
    couponCode = c.code;
    discount = couponDiscount(c, t);
  }
  const tip = input.tip ?? 0;
  const store = storeState(DEFAULT_SETTINGS, now);
  return {
    items: Object.entries(input.items).map(([id, qty]) => {
      const p = productById(Number(id))!;
      return { productId: p.id, name: p.name, unit: p.unit, price: p.price, mrp: p.mrp, qty, lineTotal: p.price * qty };
    }),
    count: t.count,
    subtotal: t.subtotal,
    mrpTotal: t.mrpTotal,
    saved: t.saved + discount,
    delivery: t.delivery,
    handling: t.handling,
    fees: t.fees,
    coupon: couponCode ?? null,
    discount,
    tip,
    total: Math.max(0, t.grand - discount + tip),
    toFreeDelivery: t.toFreeDelivery,
    areaId,
    store: { open: store.open, opensAt: store.opensAt, closesAt: store.closesAt },
  };
}

// ---------- Orders ----------

export function toApiOrder(o: OrderRecord, now = Date.now()) {
  const rest: Omit<OrderRecord, "userId"> & { userId?: string } = { ...o };
  delete rest.userId;
  const p = orderProgress(o, now);
  return {
    ...rest,
    status: p.cancelled ? "cancelled" : ORDER_STEPS[p.step].key,
    progress: p,
    canCancel: canCancel(p),
  };
}

function newOrderId(taken: OrderRecord[]) {
  const ids = new Set(taken.map((o) => o.id));
  let id: string;
  do id = "KRT" + Math.floor(100000 + Math.random() * 900000);
  while (ids.has(id));
  return id;
}

function resolveAddress(user: UserRecord, body: Record<string, unknown>): { text: string; pincode: string } {
  if (body.addressId) {
    const a = user.addresses.find((x) => x.id === body.addressId);
    if (!a) throw new ApiError(400, "bad_address", "That address was not found. Pick another one.");
    return { text: `${a.label} · ${formatAddress(a)}`, pincode: a.pincode };
  }
  const text = str(body.address, "address", { max: 300 });
  const pincode = str(body.pincode, "pincode", { max: 6, required: false }) || (text.match(/\b(\d{6})\b/)?.[1] ?? "");
  return { text, pincode };
}

export const formatAddress = (a: Address) =>
  [a.line1, a.area, a.landmark && `Near ${a.landmark}`, a.city, `${a.state} ${a.pincode}`].filter(Boolean).join(", ");

export function placeOrder(user: UserRecord, body: Record<string, unknown>) {
  const now = Date.now();
  const items = parseItems(body.items);
  const address = resolveAddress(user, body);

  // Delivery area: the one the app picked if it serves this pincode, else the pincode's own.
  const areas = address.pincode ? areasForPincode(address.pincode) : [];
  const picked = typeof body.areaId === "string" ? areaById(body.areaId) : null;
  const area = picked && (!address.pincode || picked.pincode === address.pincode || !areas.length) ? picked : areas[0];
  if (!area) throw new ApiError(400, "not_serviceable", "We don't deliver to this pincode yet.");

  const pay = (body.payment ?? {}) as Record<string, unknown>;
  const kind = (typeof pay === "string" ? pay : pay.kind) as PaymentKind;
  if (!PAYMENT_KINDS.includes(kind)) throw new ApiError(400, "bad_payment", `payment.kind must be one of: ${PAYMENT_KINDS.join(", ")}.`);
  const payLabel = str(pay.label, "payment.label", { max: 80, required: false }) || PAYMENT_LABELS[kind];

  const bill = quote({ items, coupon: str(body.coupon, "coupon", { max: 30, required: false }) || undefined, tip: parseTip(body.tip), areaId: area.id, fees: body.fees }, now);
  if (!bill.store.open) throw new ApiError(409, "store_closed", `The store is closed now. We open at ${bill.store.opensAt}.`);
  if (kind === "cod" && bill.total > COD_LIMIT) throw new ApiError(400, "cod_limit", `Cash on delivery is available up to ₹${COD_LIMIT}. Choose another payment method.`);
  if (typeof body.expectedTotal === "number" && body.expectedTotal !== bill.total) {
    throw new ApiError(409, "price_changed", `Prices changed: your total is now ₹${bill.total}. Please check and try again.`, { quote: bill });
  }

  const forOther = body.forOther as Order["forOther"] | undefined;
  const orderedBy = body.orderedBy as Order["orderedBy"] | undefined;

  return write((d) => {
    // Stock is checked and taken in the same step, so two orders can't both get the last unit.
    const short = Object.entries(items)
      .filter(([id, qty]) => (d.stock[Number(id)] ?? 0) < qty)
      .map(([id, qty]) => ({ productId: Number(id), name: productById(Number(id))!.name, wanted: qty, available: d.stock[Number(id)] ?? 0 }));
    if (short.length) throw new ApiError(409, "out_of_stock", "Some items sold out. Update your cart to continue.", { items: short });
    for (const [id, qty] of Object.entries(items)) d.stock[Number(id)] -= qty;

    const lines: OrderLine[] = Object.entries(items).map(([id, qty]) => {
      const p = productById(Number(id))!;
      return { productId: p.id, slug: p.slug, name: p.name, icon: p.icon, unit: p.unit, price: p.price, mrp: p.mrp, qty };
    });
    const order: OrderRecord = {
      id: newOrderId(d.orders),
      userId: user.id,
      placedAt: now,
      lines,
      subtotal: bill.subtotal,
      saved: bill.saved,
      delivery: bill.delivery,
      handling: bill.handling,
      total: bill.total,
      address: address.text,
      payment: payLabel,
      paymentKind: kind,
      paid: !unpaid(kind),
      rider: RIDERS[Math.floor(Math.random() * RIDERS.length)],
      areaId: area.id,
      ...(bill.tip ? { tip: bill.tip } : {}),
      ...(bill.fees.length ? { fees: bill.fees } : {}),
      ...(bill.coupon ? { coupon: bill.coupon, discount: bill.discount } : {}),
      ...(forOther && typeof forOther.name === "string" && typeof forOther.phone === "string"
        ? { forOther: { name: forOther.name.slice(0, 60), phone: forOther.phone.slice(0, 15), hidePrices: !!forOther.hidePrices } }
        : {}),
      ...(orderedBy && typeof orderedBy.id === "string" && typeof orderedBy.name === "string"
        ? { orderedBy: { id: orderedBy.id.slice(0, 40), name: orderedBy.name.slice(0, 60) } }
        : {}),
    };
    d.orders.unshift(order);
    return toApiOrder(order, now);
  });
}

export function listOrders(user: UserRecord, limit = 50) {
  const now = Date.now();
  return read((d) => d.orders.filter((o) => o.userId === user.id).slice(0, limit).map((o) => toApiOrder(o, now)));
}

export function getOrder(user: UserRecord, id: string) {
  const o = read((d) => d.orders.find((x) => x.id === id && x.userId === user.id));
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return toApiOrder(o);
}

export function cancelOrder(user: UserRecord, id: string, reason: string) {
  return write((d) => {
    const now = Date.now();
    const o = d.orders.find((x) => x.id === id && x.userId === user.id);
    if (!o) throw new ApiError(404, "not_found", "Order not found.");
    if (o.cancelledAt) throw new ApiError(409, "already_cancelled", "This order is already cancelled.");
    if (!canCancel(orderProgress(o, now))) throw new ApiError(409, "cannot_cancel", "This order is already being packed, so it can't be cancelled.");
    const refund = o.paid ? o.total : 0;
    o.cancelledAt = now;
    o.cancel = { reason, by: "customer", refund, refundTo: refund ? "wallet" : "none" };
    for (const l of o.lines) d.stock[l.productId] = (d.stock[l.productId] ?? 0) + l.qty;
    if (refund) {
      const u = d.users.find((x) => x.id === user.id)!;
      u.wallet += refund;
      u.walletTxns.unshift({ id: newId("wt"), at: now, amount: refund, note: `Refund for cancelled order #${o.id}` });
    }
    return toApiOrder(o, now);
  });
}
