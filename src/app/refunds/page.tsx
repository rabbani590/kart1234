import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";

export const metadata: Metadata = { title: "Refund & cancellation policy" };

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund & cancellation policy"
      updated="20 December 2026"
      intro="If something is wrong with your order, we make it right quickly. Most refunds go to your Kart Wallet instantly."
      sections={[
        { heading: "Cancelling an order", body: ["You can cancel for free until your order is packed. After packing, cancellation is not possible because the order is already on its way."] },
        { heading: "Damaged, missing or wrong items", body: ["Report it from the order page within 48 hours, with a photo where possible. We refund the item in full; you don't need to return perishable items."] },
        { heading: "Quality issues", body: ["If fruits, vegetables, dairy or bakery items are not fresh, report them on the same day for a full refund."] },
        { heading: "Non-returnable items", body: ["Opened personal care items and items without a quality issue cannot be returned."] },
        { heading: "How refunds are paid", body: ["Kart Wallet: instant. UPI, cards and netbanking: 3 to 5 working days. Cash on delivery orders are refunded to your wallet, or to a UPI ID you share with support."] },
      ]}
    />
  );
}
