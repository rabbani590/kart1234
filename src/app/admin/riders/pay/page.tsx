import type { Metadata } from "next";
import { Suspense } from "react";
import { RiderPay } from "@/components/admin/RiderPay";

export const metadata: Metadata = { title: "Rider earnings" };

// /admin/riders/pay?id=RD04
export default function Page() {
  return (
    <Suspense>
      <RiderPay />
    </Suspense>
  );
}
