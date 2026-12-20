import type { Metadata } from "next";
import { PaymentMethods } from "@/components/account/PaymentMethods";

export const metadata: Metadata = { title: "Payment methods" };

export default function PaymentsPage() {
  return <PaymentMethods />;
}
