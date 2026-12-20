import type { BankOffer, Coupon } from "@/lib/types-extras";

export const coupons: Coupon[] = [
  {
    code: "WELCOME50",
    title: "Flat ₹50 off on your first order",
    description: "Valid once per new account on orders above ₹199.",
    kind: "flat",
    value: 50,
    minOrder: 199,
    expires: "2027-03-31",
  },
  {
    code: "FRESH20",
    title: "20% off on fruits and vegetables",
    description: "Up to ₹80 off. Applies to the Fruits & Vegetables category only.",
    kind: "percent",
    value: 20,
    maxDiscount: 80,
    category: "fruits-vegetables",
    minOrder: 249,
    expires: "2027-01-31",
  },
  {
    code: "DAIRY30",
    title: "₹30 off on dairy and breakfast",
    description: "On orders above ₹299 with at least one dairy item.",
    kind: "flat",
    value: 30,
    minOrder: 299,
    category: "dairy-breakfast",
    expires: "2027-01-15",
  },
  {
    code: "FREEDEL",
    title: "Free delivery on any order",
    description: "Delivery fee waived, no minimum order. Twice a month.",
    kind: "delivery",
    value: 0,
    minOrder: 0,
    expires: "2027-02-28",
  },
  {
    code: "SANKRANTI100",
    title: "₹100 off for Sankranti",
    description: "Festive offer on orders above ₹799.",
    kind: "flat",
    value: 100,
    minOrder: 799,
    expires: "2027-01-16",
  },
];

export const bankOffers: BankOffer[] = [
  { id: "upi", icon: "📱", title: "10% cashback with any UPI app", detail: "Up to ₹50 Kart Wallet cashback on orders above ₹299." },
  { id: "hdfc", icon: "💳", title: "10% instant discount on HDFC Bank cards", detail: "Up to ₹75 on credit and debit cards, min order ₹499." },
  { id: "sbi", icon: "🏦", title: "₹40 off with SBI netbanking", detail: "On orders above ₹399. Once per user per month." },
  { id: "wallet", icon: "👛", title: "5% extra when you pay with Kart Wallet", detail: "Credited back to your wallet within 24 hours." },
];
