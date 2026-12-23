import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";

export const metadata: Metadata = {
  title: "Refund & cancellation policy",
  description: "How to cancel a Pakkinti Basket order, report a damaged or missing item, and get your money back.",
};

export default function RefundsPage() {
  return (
    <LegalPage
      title="Refund & cancellation policy"
      updated="23 December 2026"
      intro="If something is wrong with your order, we make it right quickly. The store checks every refund request, usually within 24 hours."
      sections={[
        { heading: "Cancelling an order", body: ["You can cancel for free until your order is packed. After packing, cancellation is not possible because the order is already on its way.", "An order you share with neighbours can be cancelled until the shared order closes. After that your neighbours count on the shared delivery, so please contact us instead."] },
        { heading: "Damaged, missing or wrong items", body: ["Report it from the order page within 48 hours, with a photo where possible. Once the store approves it, we refund the item in full; you don't need to return perishable items."] },
        { heading: "Quality issues", body: ["If fruits, vegetables, dairy or bakery items are not fresh, report them on the same day for a full refund."] },
        { heading: "Non-returnable items", body: ["Opened personal care items and items without a quality issue cannot be returned."] },
        { heading: "How refunds are paid", body: ["Orders paid online by UPI, card or netbanking are refunded to the account you paid from. We send it as soon as the refund is approved, and banks can take up to 10 working days. If your bank refuses it, the money goes to your Pakkinti Wallet.", "Orders paid with Pakkinti Wallet are refunded to the wallet at once. Cash on delivery orders are refunded to your wallet, or to a UPI ID you share with support. Khata orders come off your khata.", "If you paid online but we could not place the order, for example because an item just sold out, the money goes to your Pakkinti Wallet at once."] },
      ]}
    />
  );
}
