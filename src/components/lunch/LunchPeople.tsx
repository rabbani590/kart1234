"use client";

import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import type { OrderLunch } from "@/lib/lunch";

/** Office group lunch: whose dish is whose, and each person's part of the bill. */
export function LunchPeople({ lunch, className = "" }: { lunch: OrderLunch; className?: string }) {
  const t = useT();
  const unit = useUnit();
  return (
    <section className={`rounded-2xl border border-kart-line bg-white p-4 text-sm ${className}`}>
      <h3 className="font-bold">🍱 {t("Group lunch: whose dish is whose")}</h3>
      <p className="text-xs text-kart-muted">{t("Write each name on the box.")}</p>
      <ul className="mt-2 divide-y divide-kart-line">
        {lunch.people.map((p, i) => (
          <li key={i} className="flex items-start gap-3 py-2">
            <div className="min-w-0 flex-1">
              <b className="break-words">{p.name}</b>
              {p.items.map((x) => <span key={x.productId} className="block text-[13px] text-kart-muted">{x.qty} × {t(x.name)}, {unit(x.unit)}</span>)}
            </div>
            <b className="tabular-nums">{rupee(p.pay)}</b>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-kart-muted">{t("Each amount is their own dishes and an equal part of the delivery and fees.")}</p>
    </section>
  );
}
