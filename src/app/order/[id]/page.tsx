import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderTracking } from "@/components/orders/OrderTracking";
import { SAMPLE_ORDERS } from "@/lib/orders";

export const metadata: Metadata = { title: "Track order", robots: { index: false } };

// Orders are created in the browser, so only the sample ids are known at build time;
// any other id renders on demand and is looked up client-side.
export async function generateStaticParams() {
  return SAMPLE_ORDERS.map((o) => ({ id: o.id }));
}

export default function OrderTrackingPage({ params }: PageProps<"/order/[id]">) {
  return (
    <Suspense fallback={<div className="mt-5 min-h-screen animate-pulse rounded-3xl bg-kart-offwhite" />}>
      {params.then(({ id }) => (
        <OrderTracking id={id} />
      ))}
    </Suspense>
  );
}
