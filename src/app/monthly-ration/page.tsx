import type { Metadata } from "next";
import { Suspense } from "react";
import { MonthlyRation } from "@/components/ration/MonthlyRation";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Monthly ration in one tap",
  description: "A month's rice, dal, oil, sugar and home needs for 2, 4 or 6 people, within your budget, delivered in Vuyyuru and nearby villages.",
};

export default function MonthlyRationPage() {
  return (
    <div className="mt-5">
      <div className="mb-4 rounded-3xl bg-gradient-to-br from-amber-100 via-kart-mint to-lime-50 p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🧺 <T>Monthly ration</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>Choose how many people and your budget. We fill a basket with a month&apos;s groceries. You check it, then order.</T>
        </p>
      </div>
      <Suspense><MonthlyRation /></Suspense>
    </div>
  );
}
