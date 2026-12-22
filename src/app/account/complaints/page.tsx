import type { Metadata } from "next";
import { Suspense } from "react";
import { ComplaintsView } from "@/components/complaints/ComplaintsView";

export const metadata: Metadata = { title: "Complaints" };

export default function ComplaintsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse rounded-3xl bg-kart-offwhite" />}>
      <ComplaintsView />
    </Suspense>
  );
}
