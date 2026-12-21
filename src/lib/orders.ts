// Order types, sample order history and the mock delivery timeline.
// Kept free of "use client" so server pages (generateStaticParams) can import it.
import { productById } from "@/lib/api";

export type OrderLine = {
  productId: number;
  slug: string;
  name: string;
  icon: string;
  unit: string;
  price: number; // price paid per unit (INR)
  mrp: number;
  qty: number;
};

export type Rider = { name: string; phone: string; rating: number; vehicle: string };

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
  payment: string;
  rider: Rider;
  fulfilment?: Fulfilment; // set when a store packer handles the order (see /packer)
  areaId?: string; // delivery zone (src/lib/data/serviceability.ts)
  tip?: number;
  fees?: Fee[]; // extra charges: surge, late night, far zone
  otp?: string; // 4 digits the customer gives the rider at the door
  dispatch?: Dispatch; // set when a rider on the rider app (/rider) is delivering it
  cancel?: { reason: string; by: "customer" | "store"; refund: number; refundTo?: "wallet" | "source" | "none" };
  issues?: Issue[]; // missing, damaged or wrong items reported after delivery
};

export type Fee = { key: string; label: string; amount: number };

// The rider's side of a delivery. The rider app moves an order through these steps.
export type Dispatch = {
  riderId: string;
  assignedAt: number;
  acceptedAt?: number;
  reachedStoreAt?: number;
  arrivedAt?: number; // at the customer's door
  distanceKm: number;
  payout: number; // what the rider earns for this trip (INR), before tip
  cashCollected?: number; // cash taken at the door for cash-on-delivery orders
};

export type IssueKind = "missing" | "damaged" | "wrong" | "expired";
export type Issue = {
  id: string;
  productId: number;
  qty: number;
  kind: IssueKind;
  note?: string;
  photo?: boolean;
  at: number;
  refund: number;
  status: "refunded" | "review";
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
  { key: "packed", label: "Packing your items", note: "A Kart partner is packing your order", at: 1 },
  { key: "out", label: "Out for delivery", note: "Your rider is on the way", at: 3 },
  { key: "delivered", label: "Delivered", note: "Enjoy your groceries!", at: 10 },
] as const;

export const DELIVERY_MINUTES = ORDER_STEPS[ORDER_STEPS.length - 1].at;
export const RIDE_MINUTES = DELIVERY_MINUTES - ORDER_STEPS[2].at; // store to door

export type OrderProgress = {
  step: number; // index into ORDER_STEPS
  delivered: boolean;
  cancelled: boolean;
  secondsLeft: number; // until delivery
  fraction: number; // 0..1 of the trip so far
  arrived?: boolean; // rider is at the door waiting for the OTP
};

const OUT_AT = ORDER_STEPS[2].at;

export function orderProgress(order: Order, now: number): OrderProgress {
  const f = order.fulfilment;
  if (f && !f.handedAt) {
    // Waiting for the store: no clock until the rider has the bag.
    const step = f.startedAt && !order.cancelledAt ? 1 : 0;
    const secondsLeft = (DELIVERY_MINUTES - OUT_AT) * 60 + (f.packedAt ? 60 : 120);
    return { step, delivered: false, cancelled: !!order.cancelledAt, secondsLeft, fraction: 0 };
  }
  if (f?.handedAt) {
    // Out for delivery from the handover onwards, on the usual ride time.
    let mins = f.deliveredAt && now >= f.deliveredAt ? DELIVERY_MINUTES : OUT_AT + Math.max(0, (now - f.handedAt) / 60000);
    const d = order.dispatch;
    const arrived = !!d?.arrivedAt && mins < DELIVERY_MINUTES;
    // A rider-app delivery only ends when the rider enters the customer's OTP.
    if (d && mins < DELIVERY_MINUTES) mins = arrived ? DELIVERY_MINUTES - 1 / 60 : Math.min(mins, DELIVERY_MINUTES - 0.5);
    const delivered = mins >= DELIVERY_MINUTES;
    return {
      step: delivered ? ORDER_STEPS.length - 1 : 2,
      delivered,
      cancelled: false,
      secondsLeft: Math.max(0, Math.ceil((DELIVERY_MINUTES - mins) * 60)),
      fraction: Math.min(1, mins / DELIVERY_MINUTES),
      arrived,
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
  const out = f.handedAt ?? order.placedAt;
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

// ---- Sample history so the orders screens are not empty on first visit ----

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

export const seedOrders: Order[] = [
  seed("KRT204518", "2026-12-18T19:12:00+05:30", [[1, 2], [5, 1], [9, 1], [14, 3]], { name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" }, "UPI · PhonePe"),
  seed("KRT198734", "2026-12-14T08:40:00+05:30", [[2, 1], [7, 2], [11, 1]], { name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" }, "Cash on delivery"),
  seed("KRT187260", "2026-12-07T21:05:00+05:30", [[3, 1], [20, 2], [25, 1], [30, 1]], { name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" }, "Card · HDFC ••4421"),
];
