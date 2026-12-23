import type { Metadata } from "next";
import { MoneyAdmin } from "@/components/admin/MoneyAdmin";

export const metadata: Metadata = { title: "Money to pay" };

export default function Page() {
  return <MoneyAdmin />;
}
