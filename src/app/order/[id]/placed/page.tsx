import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderPlaced } from "@/components/checkout/OrderPlaced";

export const metadata: Metadata = { title: "Order placed", robots: { index: false } };

// Order ids are created in the browser, so only a sample id is known at build time;
// real ids render on demand and the receipt is read client-side.
export async function generateStaticParams() {
  return [{ id: "PB000000" }];
}

export default function OrderPlacedPage({ params }: PageProps<"/order/[id]/placed">) {
  return (
    <Suspense fallback={<div className="mx-auto my-20 h-64 max-w-xl animate-pulse rounded-3xl bg-kart-offwhite" />}>
      <PlacedWithId params={params} />
    </Suspense>
  );
}

async function PlacedWithId({ params }: { params: PageProps<"/order/[id]/placed">["params"] }) {
  const { id } = await params;
  return <OrderPlaced id={decodeURIComponent(id)} />;
}
