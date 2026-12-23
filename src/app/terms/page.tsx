import type { Metadata } from "next";
import { LegalPage } from "@/components/content/LegalPage";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for browsing and ordering on the Pakkinti Basket website and app.",
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      updated="23 December 2026"
      intro="These terms apply when you use the Pakkinti Basket website or app to browse or order. They are a starting draft and will be reviewed by a lawyer before launch."
      sections={[
        { heading: "Who we are", body: ["Pakkinti Basket operates a grocery delivery service in Vuyyuru, Andhra Pradesh. By placing an order you agree to these terms."] },
        { heading: "Your account", body: ["You need a valid Indian mobile number to sign up. Keep your OTP private; you are responsible for orders placed from your account."] },
        { heading: "Orders and pricing", body: ["Prices shown include taxes. We may cancel an order if an item is out of stock or a price was shown in error, and we will refund anything you paid.", "Delivery times are estimates and can change because of weather, traffic or demand."] },
        { heading: "Payments", body: ["We accept UPI, cards, netbanking, Pakkinti Wallet and cash on delivery. Payment partners process card and bank details; Pakkinti Basket does not store them."] },
        { heading: "Coupons and wallet", body: ["Each coupon can be used once per customer. Coupons have their own conditions and can be withdrawn at any time. Wallet balance cannot be transferred or withdrawn as cash, except where the law requires."] },
        { heading: "Acceptable use", body: ["Do not misuse the service, abuse delivery partners, or create multiple accounts to claim offers. We may suspend accounts that do."] },
        { heading: "Liability", body: ["Our liability for any order is limited to the amount you paid for it, as far as the law allows."] },
        { heading: "Governing law", body: ["These terms are governed by Indian law, and courts in Andhra Pradesh have jurisdiction."] },
      ]}
    />
  );
}
