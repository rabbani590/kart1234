import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="20 December 2026"
      intro="We collect only what we need to deliver your groceries, and we never sell your data. This is a starting draft, to be reviewed against the Digital Personal Data Protection Act, 2023 before launch."
      sections={[
        { heading: "What we collect", body: ["Your name, phone number, delivery addresses, order history and payment status. With your permission, your location to find the nearest store."] },
        { heading: "How we use it", body: ["To take and deliver orders, handle refunds and support, prevent fraud, and, if you opt in, send offers."] },
        { heading: "Who we share it with", body: ["Delivery partners see your name, address and phone number for the order they carry. Payment partners process payments. We share nothing else unless the law requires it."] },
        { heading: "How long we keep it", body: ["As long as your account is active, and afterwards only as long as tax and accounting laws require."] },
        { heading: "Your choices", body: ["You can view and update your details in your account, turn off marketing messages, or ask us to delete your account. Deletion is completed within 30 days."] },
        { heading: "Contact", body: ["Write to our grievance officer through the Help page with any privacy question or complaint."] },
      ]}
    />
  );
}
