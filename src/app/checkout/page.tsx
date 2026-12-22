import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/CheckoutView";
import { payMode } from "@/server/payments-mode";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

// Read when the site is built: changing the payment keys needs a new deploy, as on Vercel anyway.
export default function CheckoutPage() {
  return <CheckoutView payMode={payMode()} />;
}
