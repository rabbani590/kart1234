import type { Metadata } from "next";
import { Suspense } from "react";
import { KidsCorner, KidsLoading } from "@/components/kids/KidsCorner";

export const metadata: Metadata = {
  title: "Kids corner: school snack boxes and stationery",
  description: "Snack boxes for school, pencils, notebooks and more in big pictures. Parents choose together with their children.",
};

export default function KidsPage() {
  return (
    <Suspense fallback={<KidsLoading />}>
      <KidsCorner />
    </Suspense>
  );
}
