// Order types, sample order history and the mock delivery timeline.
// Kept free of "use client" so server pages (generateStaticParams) can import it.
import type { OrderSlot } from "@/lib/delivery-slot";
import { productById } from "@/lib/api";
import type { OrderLunch } from "@/lib/lunch";
import type { OrderTogether } from "@/lib/together";
import type { GeoPoint } from "@/lib/types";
import { SAMPLE_DATA } from "@/lib/sample-data";
import type { Dispatch } from "@/server/store/rider-types";

export type OrderLine = {
  productId: number;
  slug: string;
  name: string;
  icon: string;
  unit: string; // with the size and add-ons picked: "Full + Raita"
  size?: string; // local shops: the size and add-ons by themselves
  extras?: string[];
  price: number; // price paid per unit (INR), add-ons included
  mrp: number;
  qty: number;
  unstocked?: true; // made to order for a repeating delivery: nothing was taken off the shelf
};

export type Rider = { name: string; phone: string; rating: number; vehicle: string };

export type OrderShop = { id: string; name: string; kind: string; icon: string; phone: string; address: string; lat: number; lng: number; etaMinutes?: number; rideMinutes?: number };

/** Where the customer collects an order themselves. */
export type PickupPlace = { name: string; address: string; phone: string; lat?: number; lng?: number };

/** Google Maps directions: to the shop's own spot when it is marked, else by its address. */
export const pickupMapUrl = (p: PickupPlace) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.lat !== undefined && p.lng !== undefined ? `${p.lat},${p.lng}` : `${p.name}, ${p.address}`)}`;

export type Order = {
  id: string;
  placedAt: number; // epoch ms
  cancelledAt?: number;
  lines: OrderLine[];
  subtotal: number;
  saved: number;
  delivery: number;
  handling: number;
  total: number;
  address: string;
  spot?: GeoPoint; // the house on the map, when the customer marked it
  payment: string;
  rider: Rider;
  fulfilment?: Fulfilment; // set when a store packer handles the order (see /packer)
  shop?: OrderShop; // the local shop it was ordered from (left out: Pakkinti Basket itself)
  pickup?: PickupPlace; // the customer collects it: no rider and no delivery charge
  areaId?: string; // delivery zone (src/lib/data/serviceability.ts)
  tip?: number;
  coupon?: string;
  discount?: number; // what the coupon took off
  platformFee?: { amount: number; paidBy: "customer" | "shop" }; // what Pakkinti Basket earns; in the total only when the customer pays
  fees?: Fee[]; // extra charges: platform fee, surge, late night, far zone
  cancel?: { reason: string; by: "customer" | "store"; refund: number; refundTo?: "wallet" | "source" | "none" };
  bankRefunds?: BankRefund[]; // orders paid online only
  issues?: Issue[]; // missing, damaged or wrong items reported after delivery
  orderedBy?: { id: string; name: string }; // family member who placed it (src/lib/store/family.ts)
  deliveryCode?: string; // the customer reads it to the rider at the door
  riderAssigned?: boolean; // from the server: false until a real rider has the order
  dispatch?: Dispatch; // the rider's side of the delivery; only the store team gets this
  slot?: OrderSlot; // the delivery time the customer picked; left out = as soon as possible
  repeat?: { id: string; date: string }; // made by a repeating delivery (src/server/repeats.ts) for that day
  note?: string; // delivery instructions from the customer
  together?: OrderTogether; // ordered with neighbours: one delivery charge and one rider trip for all of them
  lunch?: OrderLunch; // office group lunch: whose dish is whose
  forOther?: { name: string; phone: string; hidePrices: boolean }; // sent to parents / family at another address
};

/** Money on its way back to the bank or UPI account an order was paid from. */
export type BankRefund = {
  id: string; // also the refund's number at Cashfree
  amount: number;
  at: number;
  status: "waiting" | "sent" | "done" | "wallet"; // sent: Cashfree has it; wallet: the bank refused, so it is in the Pakkinti wallet
  tries?: number;
};
export const PAID_ONLINE = "Paid online"; // the payment label of those orders
/** Refunds of an order paid online go back to the bank, not to the Pakkinti wallet. */
export const paidOnline = (o: Pick<Order, "payment">) => o.payment === PAID_ONLINE;

export type Fee = { key: string; label: string; amount: number };

export type IssueKind = "missing" | "damaged" | "wrong" | "expired";
export type Issue = {
  id: string;
  productId: number;
  qty: number;
  kind: IssueKind;
  note?: string;
  photo?: boolean;
  photos?: string[]; // private: opened through the API by this customer and the store
  at: number;
  refund: number;
  status: "refunded" | "review" | "declined";
};

// In-store picking. Orders placed while a packer is signed in wait for the packer
// instead of following the timed demo timeline below.
export type PackLine = {
  picked: number; // units picked of the ordered product
  missing?: number; // units not available (refunded)
  // Replacement for some units. The customer approves it on the tracking page;
  // a rejected replacement is refunded like a missing item. No status = approved (older orders).
  sub?: {
    productId: number;
    name: string;
    icon: string;
    unit: string;
    qty: number;
    price?: number;
    status?: "pending" | "approved" | "rejected";
    askedAt?: number;
  };
};

export type Fulfilment = {
  packer?: string;
  startedAt?: number;
  packedAt?: number;
  handedAt?: number;
  deliveredAt?: number; // set when the store marks it delivered early
  bags?: number;
  lines: Record<number, PackLine>; // by productId
};

// Mock timeline: minutes after placing when each step starts.
export const ORDER_STEPS = [
  { key: "placed", label: "Order placed", note: "We have received your order", at: 0 },
  { key: "packed", label: "Packing your items", note: "A Pakkinti Basket partner is packing your order", at: 1 },
  { key: "out", label: "Out for delivery", note: "Your rider is on the way", at: 3 },
  { key: "delivered", label: "Delivered", note: "Enjoy your groceries!", at: 10 },
] as const;

// An order the customer collects: ready at the store instead of on the way.
const PICKUP_STEPS = [
  ORDER_STEPS[0],
  { ...ORDER_STEPS[1], note: "The store is packing your order" },
  { key: "ready", label: "Ready to collect", note: "Come to the store and show your code", at: ORDER_STEPS[2].at },
  { key: "delivered", label: "Collected", note: "Thank you for shopping with us!", at: ORDER_STEPS[3].at },
] as const;
export const stepsOf = (o: Pick<Order, "pickup">) => (o.pickup ? PICKUP_STEPS : ORDER_STEPS);

/** The payment line of an order that is paid when it is collected. */
export const PAY_AT_STORE = "Pay at the store";
/** Nothing paid yet: cash (or UPI) at the door or at the store. */
export const paysLater = (o: Pick<Order, "payment">) => /on delivery|at the store/i.test(o.payment);

export const DELIVERY_MINUTES = ORDER_STEPS[ORDER_STEPS.length - 1].at;

export type OrderProgress = {
  step: number; // index into ORDER_STEPS
  delivered: boolean;
  cancelled: boolean;
  secondsLeft: number; // until delivery
  fraction: number; // 0..1 of the trip so far
};

const OUT_AT = ORDER_STEPS[2].at;

/** For a local shop's order: the time it needs is its own, and the ride is still to come however late it runs. */
export function shopSecondsLeft(shop: OrderShop, placedAt: number, now: number, handedAt?: number) {
  const ride = shop.rideMinutes ?? DELIVERY_MINUTES - OUT_AT;
  const left = handedAt ? Math.max(0.5, ride - (now - handedAt) / 60000) : Math.max(ride, (shop.etaMinutes ?? 0) - (now - placedAt) / 60000);
  return Math.round(left * 60);
}

export function orderProgress(order: Order, now: number): OrderProgress {
  const f = order.fulfilment;
  if (order.pickup && f && !order.cancelledAt) {
    // No clock: it is ready when the store has packed it, and done when they hand it over.
    const step = f.deliveredAt ? 3 : f.packedAt ? 2 : f.startedAt ? 1 : 0;
    return { step, delivered: step === 3, cancelled: false, secondsLeft: 0, fraction: step / 3 };
  }
  if (f && !f.handedAt) {
    // Waiting for the store: no clock until the rider has the bag.
    const step = f.startedAt && !order.cancelledAt ? 1 : 0;
    const secondsLeft = order.shop
      ? shopSecondsLeft(order.shop, order.placedAt, now)
      : (DELIVERY_MINUTES - OUT_AT) * 60 + (f.packedAt ? 60 : 120);
    return { step, delivered: false, cancelled: !!order.cancelledAt, secondsLeft, fraction: 0 };
  }
  if (f?.handedAt) {
    // Out for delivery from the handover onwards, on the usual ride time.
    // Delivered only when the store marks it (no timer), so tracking matches the store.
    const delivered = !!f.deliveredAt && now >= f.deliveredAt;
    const usual = DELIVERY_MINUTES - OUT_AT;
    const ride = order.shop?.rideMinutes ?? usual;
    const done = delivered ? 1 : Math.min(1 - 0.5 / ride, Math.max(0, (now - f.handedAt) / 60000 / ride)); // of the ride
    const mins = OUT_AT + done * usual;
    return {
      step: delivered ? ORDER_STEPS.length - 1 : 2,
      delivered,
      cancelled: false,
      secondsLeft: Math.round((1 - done) * ride * 60),
      fraction: Math.min(1, mins / DELIVERY_MINUTES),
    };
  }
  const end = order.cancelledAt ?? now;
  const mins = Math.max(0, (end - order.placedAt) / 60000);
  let step = 0;
  ORDER_STEPS.forEach((s, i) => {
    if (mins >= s.at) step = i;
  });
  const delivered = !order.cancelledAt && step === ORDER_STEPS.length - 1;
  return {
    step,
    delivered,
    cancelled: !!order.cancelledAt,
    secondsLeft: Math.max(0, Math.ceil(DELIVERY_MINUTES * 60 - mins * 60)),
    fraction: Math.min(1, mins / DELIVERY_MINUTES),
  };
}

// When a step started (ms), for the tracking timeline.
export function stepStartedAt(order: Order, step: number): number {
  const f = order.fulfilment;
  if (!f) return order.placedAt + ORDER_STEPS[step].at * 60000;
  if (step === 0) return order.placedAt;
  if (step === 1) return f.startedAt ?? order.placedAt;
  const out = (order.pickup ? f.packedAt : f.handedAt) ?? order.placedAt;
  return step === 2 ? out : (f.deliveredAt ?? out + (DELIVERY_MINUTES - OUT_AT) * 60000);
}

// Orders can be cancelled until they are packed.
export const canCancel = (p: OrderProgress) => !p.cancelled && p.step < 1;

export const itemCount = (o: Order) => o.lines.reduce((n, l) => n + l.qty, 0);

export function formatOrderDate(ms: number) {
  return new Date(ms).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ---- Sample history for test copies, so the orders screens are not empty on first visit ----

function seed(id: string, placedAt: string, items: [number, number][], rider: Rider, payment: string): Order {
  const lines: OrderLine[] = items.flatMap(([pid, qty]) => {
    const p = productById(pid);
    return p ? [{ productId: p.id, slug: p.slug, name: p.name, icon: p.icon, unit: p.unit, price: p.price, mrp: p.mrp, qty }] : [];
  });
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const mrp = lines.reduce((s, l) => s + l.mrp * l.qty, 0);
  const delivery = subtotal >= 199 ? 0 : 25;
  const handling = 4;
  return {
    id,
    placedAt: new Date(placedAt).getTime(),
    lines,
    subtotal,
    saved: mrp - subtotal,
    delivery,
    handling,
    total: subtotal + delivery + handling,
    address: "Home · Main Road, Vuyyuru, Andhra Pradesh 521165",
    payment,
    rider,
  };
}

export const SAMPLE_ORDERS: Order[] = [
  seed("PB204518", "2026-12-18T19:12:00+05:30", [[1, 2], [5, 1], [9, 1], [14, 3]], { name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" }, "UPI · PhonePe"),
  seed("PB198734", "2026-12-14T08:40:00+05:30", [[2, 1], [7, 2], [11, 1]], { name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" }, "Cash on delivery"),
  seed("PB187260", "2026-12-07T21:05:00+05:30", [[3, 1], [20, 2], [25, 1], [30, 1]], { name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" }, "Card · HDFC ••4421"),
];

export const seedOrders: Order[] = SAMPLE_DATA ? SAMPLE_ORDERS : [];

/** Sample order numbers, with the KRT ones from before the shop was renamed. */
export const SAMPLE_ORDER_IDS = SAMPLE_ORDERS.flatMap((o) => [o.id, o.id.replace("PB", "KRT")]);
/** One of the invented orders above. The time is checked too: a real order can get the same number. */
export const isSampleOrder = (o: { id: string; placedAt: number }) => {
  const i = SAMPLE_ORDER_IDS.indexOf(o.id);
  return i >= 0 && SAMPLE_ORDERS[Math.floor(i / 2)].placedAt === o.placedAt;
};

/** Until a real rider takes the order. */
export const NO_RIDER: Rider = { name: "", phone: "", rating: 0, vehicle: "" };
