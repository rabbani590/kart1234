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
};

// Mock timeline: minutes after placing when each step starts.
export const ORDER_STEPS = [
  { key: "placed", label: "Order placed", note: "We have received your order", at: 0 },
  { key: "packed", label: "Packing your items", note: "A Kart partner is packing your order", at: 1 },
  { key: "out", label: "Out for delivery", note: "Your rider is on the way", at: 3 },
  { key: "delivered", label: "Delivered", note: "Enjoy your groceries!", at: 10 },
] as const;

export const DELIVERY_MINUTES = ORDER_STEPS[ORDER_STEPS.length - 1].at;

export type OrderProgress = {
  step: number; // index into ORDER_STEPS
  delivered: boolean;
  cancelled: boolean;
  secondsLeft: number; // until delivery
  fraction: number; // 0..1 of the trip so far
};

export function orderProgress(order: Order, now: number): OrderProgress {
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
