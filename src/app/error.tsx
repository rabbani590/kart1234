"use client";

import { useEffect } from "react";
import { T } from "@/components/i18n/T";
import { reportProblem } from "@/lib/report-problem";

// Shown in place of a page that broke. The rest of the site keeps working.
export default function PageError({ error }: { error: Error }) {
  useEffect(() => reportProblem(error), [error]);
  return (
    <div className="py-20 text-center">
      <div className="text-7xl">🧺</div>
      <h1 className="mt-4 text-2xl font-extrabold">
        <T>Something went wrong</T>
      </h1>
      <p className="mt-1 text-kart-muted">
        <T>Your cart is safe. Please try again.</T>
      </p>
      <button type="button" onClick={() => location.reload()} className="mt-6 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
        <T>Try again</T>
      </button>
    </div>
  );
}
