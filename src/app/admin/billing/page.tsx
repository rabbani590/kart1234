import type { Metadata } from "next";
import { CounterBilling } from "@/components/admin/CounterBilling";

export const metadata: Metadata = { title: "Counter billing" };

export default function Page() {
  return (
    <CounterBilling />
  );
}
