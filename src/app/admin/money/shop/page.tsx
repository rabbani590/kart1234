import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopMoney } from "@/components/admin/ShopMoney";

export const metadata: Metadata = { title: "Shop's money" };

// /admin/money/shop?id=ST03
export default function Page() {
  return (
    <Suspense>
      <ShopMoney />
    </Suspense>
  );
}
