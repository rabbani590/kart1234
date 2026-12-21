"use client";

import Link from "next/link";
import { useState } from "react";
import { useRegularList, useRegularListHydrated } from "@/lib/store/regular-list";
import { useT } from "@/lib/i18n";

// In the cart: keep this cart as "My regular list" for next month.
export function SaveAsRegular({ items, onNavigate }: { items: Record<number, number>; onNavigate?: () => void }) {
  const t = useT();
  const ready = useRegularListHydrated();
  const hasList = useRegularList((s) => Object.keys(s.items).length > 0);
  const merge = useRegularList((s) => s.merge);
  const replace = useRegularList((s) => s.replace);
  const [saved, setSaved] = useState(false);
  if (!ready) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-amber-50 p-3.5 text-sm">
      <span className="text-2xl" aria-hidden>🗒️</span>
      {saved ? (
        <>
          <b className="flex-1">{t("Saved to My regular list")}</b>
          <Link href="/regular-list" onClick={onNavigate} className="font-bold text-kart-green-dark">
            {t("See list")} ›
          </Link>
        </>
      ) : (
        <>
          <span className="min-w-40 flex-1">
            <b className="block">{t("Buy these every month?")}</b>
            {t("Save them, and next time add all in one tap.")}
          </span>
          <button
            type="button"
            onClick={() => {
              if (hasList) merge(items);
              else replace(items);
              setSaved(true);
            }}
            className="rounded-xl border-2 border-kart-green bg-white px-3.5 py-2 font-bold text-kart-green-dark hover:bg-kart-mint"
          >
            {t(hasList ? "Add to my regular list" : "Save as my regular list")}
          </button>
        </>
      )}
    </div>
  );
}
