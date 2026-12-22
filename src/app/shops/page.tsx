import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopsList, ShopsView } from "@/components/shops/ShopsView";

export const metadata: Metadata = {
  title: "Local shops in Vuyyuru: order online",
  description: "Order from restaurants, vegetable shops, medical shops and more in your town, delivered to your door.",
};

export default function ShopsPage() {
  return (
    <Suspense fallback={<ShopsList />}>
      <ShopsView />
    </Suspense>
  );
}
