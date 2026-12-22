import type { Metadata } from "next";
import { Suspense } from "react";
import { AppMap } from "@/components/map/AppMap";

// Not for visitors: the phone apps show this page inside their order screens.
export const metadata: Metadata = { title: "Live map", robots: { index: false, follow: false } };

export default function LiveMapPage() {
  return (
    <Suspense>
      <AppMap />
    </Suspense>
  );
}
