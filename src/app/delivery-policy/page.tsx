import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";
import { rupee } from "@/lib/format";
import { DELIVERY_FEE, FREE_DELIVERY_ABOVE, PLATFORM_FEE } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Delivery policy: areas, time and charges",
  description: "Where Pakkinti Basket delivers, how long it takes, what delivery costs and how to collect an order yourself.",
};

export default function DeliveryPolicyPage() {
  return (
    <LegalPage
      title="Delivery policy"
      updated="23 December 2026"
      intro="We bring your order to your door. We do not send orders by post or courier."
      sections={[
        { heading: "Where we deliver", body: ["We deliver in the Vuyyuru, Kankipadu, Pamarru and Pamidimukkala mandals of Andhra Pradesh. Checkout tells you if we can't reach your address, before you pay."] },
        { heading: "Delivery time", body: ["Most orders arrive on the same day, often within 10 to 30 minutes in Vuyyuru. Villages farther away and orders from local shops can take longer. You can also pick a later time for our own products.", "Times are estimates. Weather, traffic and busy hours can change them."] },
        { heading: "Delivery charge", body: [`Delivery costs ${rupee(DELIVERY_FEE)}. It is free when you buy our own products for ${rupee(FREE_DELIVERY_ABOVE)} or more. Orders from local shops always have the delivery charge.`, `A platform fee of ${rupee(PLATFORM_FEE)} applies to every order. Farther villages, late nights and busy hours can add a small charge. You see every charge before you place the order.`, "When you order with neighbours, you pay the normal delivery charge first. After the shared order closes, the charge is split between the homes and the difference goes back the way you paid."] },
        { heading: "Receiving your order", body: ["Give the delivery partner the code shown on your order page when you have your items."] },
        { heading: "Late, missing or damaged", body: ["Contact us if your order is late. If something is missing or damaged, report it from the order page within 48 hours, as our refund policy explains."] },
      ]}
    />
  );
}
