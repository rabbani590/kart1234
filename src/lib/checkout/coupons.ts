// Coupon maths, shared by checkout and the server. The coupons themselves come from the store admin
// (src/server/coupons.ts, GET /api/coupons).
import { SAMPLE_DATA } from "@/lib/sample-data";
import type { CartTotals } from "@/lib/pricing";

export type Coupon = {
  code: string;
  title: string;
  description: string;
  minOrder: number;
  kind: "flat" | "percent" | "free-delivery";
  value: number; // rupees for flat, percent for percent
  maxDiscount?: number;
  until?: string; // last day, YYYY-MM-DD in India
  firstOrder?: boolean; // only for a customer without an earlier order
};

/** Test copies start with these; the live site starts with none. */
export const SAMPLE_COUPONS: Coupon[] = !SAMPLE_DATA ? [] : [
  {
    code: "WELCOME100",
    title: "₹100 off your first order",
    description: "On orders above ₹499",
    minOrder: 499,
    kind: "flat",
    value: 100,
  },
  {
    code: "VUYYURU50",
    title: "₹50 off in Vuyyuru",
    description: "Launch offer on orders above ₹249",
    minOrder: 249,
    kind: "flat",
    value: 50,
  },
  {
    code: "FRESH10",
    title: "10% off, up to ₹75",
    description: "On orders above ₹199",
    minOrder: 199,
    kind: "percent",
    value: 10,
    maxDiscount: 75,
  },
  {
    code: "FREEDEL",
    title: "Free delivery",
    description: "No delivery charge on any order",
    minOrder: 0,
    kind: "free-delivery",
    value: 0,
  },
];

export function couponError(c: Coupon, t: CartTotals): string | null {
  if (t.subtotal < c.minOrder) return `Add ₹${c.minOrder - t.subtotal} more to use ${c.code}`;
  if (c.kind === "free-delivery" && t.delivery === 0) return "Delivery is already free on this order";
  return null;
}

export function couponDiscount(c: Coupon | null, t: CartTotals): number {
  if (!c || couponError(c, t)) return 0;
  if (c.kind === "flat") return Math.min(c.value, t.subtotal);
  if (c.kind === "percent") return Math.min(Math.round((t.subtotal * c.value) / 100), c.maxDiscount ?? Infinity);
  return t.delivery;
}
