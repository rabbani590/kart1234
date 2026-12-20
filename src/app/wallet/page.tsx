import type { Metadata } from "next";
import { WalletView } from "@/components/account/WalletView";
import { PageTitle } from "@/components/content/PageTitle";

export const metadata: Metadata = { title: "Kart Wallet" };

export default function WalletPage() {
  return (
    <div>
      <PageTitle title="Kart Wallet" sub="Your balance, top-ups, refunds and cashback in one place." />
      <WalletView />
    </div>
  );
}
