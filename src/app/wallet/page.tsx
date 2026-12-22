import type { Metadata } from "next";
import { WalletView } from "@/components/account/WalletView";
import { payMode } from "@/server/payments-mode";
import { PageTitle } from "@/components/content/PageTitle";

export const metadata: Metadata = { title: "Pakkinti Wallet", robots: { index: false } };

export default function WalletPage() {
  return (
    <div>
      <PageTitle title="Pakkinti Wallet" sub="Your balance, top-ups, refunds and cashback in one place." />
      <WalletView payMode={payMode()} />
    </div>
  );
}
