import type { Metadata } from "next";
import { Suspense } from "react";
import { ShopPageView } from "@/components/shops/ShopPageView";

export const metadata: Metadata = { title: "Shop" };

// Shops are added while the site runs, so any id opens and its items load in the browser.
export async function generateStaticParams() {
  return [{ id: "ST01" }];
}

export default function ShopPage({ params }: PageProps<"/shops/[id]">) {
  return (
    // A tall fallback: with nothing on the page the browser opens it scrolled down to the footer.
    <Suspense fallback={<div className="mt-5 min-h-screen animate-pulse rounded-3xl bg-kart-offwhite" />}>
      {params.then(({ id }) => (
        <ShopPageView id={id.toUpperCase()} />
      ))}
    </Suspense>
  );
}
