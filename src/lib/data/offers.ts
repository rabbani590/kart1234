import { SAMPLE_DATA } from "@/lib/sample-data";
import type { BankOffer, Coupon } from "@/lib/types-extras";

// Same codes as checkout (src/lib/checkout/coupons.ts), so every code shown here works in the cart.
// The live site has none until the store decides its own offers.
export const coupons: Coupon[] = !SAMPLE_DATA ? [] : [
  {
    code: "WELCOME100",
    title: "₹100 off your first order",
    description: "On orders above ₹499.",
    kind: "flat",
    value: 100,
    minOrder: 499,
    expires: "2027-03-31",
  },
  {
    code: "VUYYURU50",
    title: "₹50 off in Vuyyuru",
    description: "Launch offer on orders above ₹249.",
    kind: "flat",
    value: 50,
    minOrder: 249,
    expires: "2027-02-28",
  },
  {
    code: "FRESH10",
    title: "10% off, up to ₹75",
    description: "On orders above ₹199.",
    kind: "percent",
    value: 10,
    maxDiscount: 75,
    minOrder: 199,
    expires: "2027-01-31",
  },
  {
    code: "FREEDEL",
    title: "Free delivery on any order",
    description: "Delivery fee waived, no minimum order.",
    kind: "delivery",
    value: 0,
    minOrder: 0,
    expires: "2027-02-28",
  },
];

// Checkout doesn't give these, so the live site doesn't promise them.
export const bankOffers: BankOffer[] = !SAMPLE_DATA ? [] : [
  { id: "upi", icon: "📱", title: "10% cashback with any UPI app", detail: "Up to ₹50 Pakkinti Wallet cashback on orders above ₹299." },
  { id: "hdfc", icon: "💳", title: "10% instant discount on HDFC Bank cards", detail: "Up to ₹75 on credit and debit cards, min order ₹499." },
  { id: "sbi", icon: "🏦", title: "₹40 off with SBI netbanking", detail: "On orders above ₹399. Once per user per month." },
  { id: "wallet", icon: "👛", title: "5% extra when you pay with Pakkinti Wallet", detail: "Credited back to your wallet within 24 hours." },
];
