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
    <Suspense>
      {params.then(({ id }) => (
        <ShopPageView id={id.toUpperCase()} />
      ))}
    </Suspense>
  );
}
