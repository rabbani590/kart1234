import type { Metadata } from "next";
import { OrderAgain } from "@/components/home/OrderAgain";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = { title: "Order again", robots: { index: false } };

export default function OrderAgainPage() {
  return (
    <div className="mt-5">
      <h1 className="text-2xl font-extrabold">
        <T>Order again</T>
      </h1>
      <p className="mb-5 text-kart-muted">
        <T>Items from your past orders, ready to add back to your cart.</T>
      </p>
      <OrderAgain variant="grid" />
    </div>
  );
}
