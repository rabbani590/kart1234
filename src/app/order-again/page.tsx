import type { Metadata } from "next";
import { OrderAgain } from "@/components/home/OrderAgain";

export const metadata: Metadata = { title: "Order again" };

export default function OrderAgainPage() {
  return (
    <div className="mt-5">
      <h1 className="text-2xl font-extrabold">Order again</h1>
      <p className="mb-5 text-kart-muted">Items from your past orders, ready to add back to your cart.</p>
      <OrderAgain variant="grid" />
    </div>
  );
}
