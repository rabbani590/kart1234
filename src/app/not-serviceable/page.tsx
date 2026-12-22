import type { Metadata } from "next";
import { Suspense } from "react";
import { NotServiceable } from "@/components/location/NotServiceable";

export const metadata: Metadata = { title: "Not delivering here yet", robots: { index: false } };

export default function NotServiceablePage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-kart-muted">Loading…</p>}>
      <NotServiceable />
    </Suspense>
  );
}
