import type { Metadata } from "next";
import { Suspense } from "react";
import { FestivalCalendar } from "@/components/festivals/FestivalCalendar";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Telugu festival calendar and pooja kits",
  description: "Sankranti, Ugadi, Vinayaka Chavithi, Dasara, Deepavali and more: festival kits and pooja items, ready before each festival.",
};

export default function FestivalsPage() {
  return (
    <div className="mt-5">
      <div className="mb-5 rounded-3xl bg-gradient-to-br from-amber-100 via-orange-50 to-kart-mint p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🎉 <T>Festival calendar</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>Every festival&apos;s kit and pooja items, ready a few weeks before the day.</T>
        </p>
      </div>
      <Suspense fallback={<div className="h-96" />}>
        <FestivalCalendar />
      </Suspense>
    </div>
  );
}
