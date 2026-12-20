import type { Metadata } from "next";
import { OrdersList } from "@/components/orders/OrdersList";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = { title: "My orders" };

export default function OrdersPage() {
  return (
    <div className="mx-auto mt-5 max-w-3xl">
      <h1 className="mb-4 text-2xl font-extrabold">
        <T>My orders</T>
      </h1>
      <OrdersList />
    </div>
  );
}
