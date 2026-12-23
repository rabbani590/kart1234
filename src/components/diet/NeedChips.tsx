"use client";

import { NEEDS, type Need } from "@/lib/nutrition";
import { useT } from "@/lib/i18n";

export function NeedChips({ value, onToggle, small = false }: { value: readonly Need[]; onToggle: (n: Need) => void; small?: boolean }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {NEEDS.map((n) => {
        const on = value.includes(n.id);
        return (
          <button
            key={n.id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(n.id)}
            className={`rounded-full border-[1.5px] font-semibold ${small ? "px-3 py-1.5 text-[13px]" : "px-4 py-2.5 text-[15px]"} ${on ? "border-kart-green bg-kart-green text-white" : "border-kart-line bg-white hover:border-kart-green"}`}
          >
            {on ? "✓" : n.icon} {t(n.label)}
          </button>
        );
      })}
    </div>
  );
}
