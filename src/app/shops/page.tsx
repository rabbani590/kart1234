import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopsView } from "@/components/shops/ShopsView";

export const metadata: Metadata = {
  title: "Local shops",
  description: "Order from restaurants, vegetable shops, medical shops and more in your town, delivered to your door.",
};

export default function ShopsPage() {
  return (
    <Suspense fallback={<div className="mt-5 h-96 animate-pulse rounded-3xl bg-kart-offwhite" />}>
      <ShopsView />
    </Suspense>
  );
}
