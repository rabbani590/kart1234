"use client";

import { useT } from "@/lib/i18n";

// Big − 2 + buttons, easy to hit for older hands.
export function BigStepper({ qty, onChange, max = 99 }: { qty: number; onChange: (q: number) => void; max?: number }) {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center overflow-hidden rounded-xl border-2 border-kart-green bg-white text-kart-green-dark">
      <button type="button" aria-label={t("One less")} onClick={() => onChange(qty - 1)} className="grid size-11 place-items-center text-2xl font-extrabold hover:bg-kart-mint">
        −
      </button>
      <span className="min-w-8 text-center text-lg font-extrabold" aria-live="polite">{qty}</span>
      <button
        type="button"
        aria-label={t("One more")}
        disabled={qty >= max}
        onClick={() => onChange(qty + 1)}
        className="grid size-11 place-items-center text-2xl font-extrabold hover:bg-kart-mint disabled:opacity-40"
      >
        +
      </button>
    </div>
  );
}
