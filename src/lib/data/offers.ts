import { SAMPLE_DATA } from "@/lib/sample-data";
import type { BankOffer } from "@/lib/types-extras";

// Checkout doesn't give these, so the live site doesn't promise them.
export const bankOffers: BankOffer[] = !SAMPLE_DATA ? [] : [
  { id: "upi", icon: "📱", title: "10% cashback with any UPI app", detail: "Up to ₹50 Pakkinti Wallet cashback on orders above ₹299." },
  { id: "hdfc", icon: "💳", title: "10% instant discount on HDFC Bank cards", detail: "Up to ₹75 on credit and debit cards, min order ₹499." },
  { id: "sbi", icon: "🏦", title: "₹40 off with SBI netbanking", detail: "On orders above ₹399. Once per user per month." },
  { id: "wallet", icon: "👛", title: "5% extra when you pay with Pakkinti Wallet", detail: "Credited back to your wallet within 24 hours." },
];
