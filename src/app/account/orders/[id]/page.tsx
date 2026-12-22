import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderDetail } from "@/components/orders/OrderDetail";
import { SAMPLE_ORDERS } from "@/lib/orders";

export const metadata: Metadata = { title: "Order details" };

export async function generateStaticParams() {
  return SAMPLE_ORDERS.map((o) => ({ id: o.id }));
}

export default function OrderDetailPage({ params }: PageProps<"/account/orders/[id]">) {
  return (
    <div className="mx-auto mt-5 max-w-3xl">
      <Suspense fallback={<div className="mt-5 min-h-screen animate-pulse rounded-3xl bg-kart-offwhite" />}>
        {params.then(({ id }) => (
          <OrderDetail id={id} />
        ))}
      </Suspense>
    </div>
  );
}
