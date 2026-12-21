"use client";

import Link from "next/link";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Product } from "@/lib/types";
import { useMandiBoard } from "@/components/mandi/useMandiBoard";

/** On a vegetable's page: today's mandi rate next to our per-kg price. */
export function MandiNote({ product }: { product: Product }) {
  const t = useT();
  const { ready, rows } = useMandiBoard();
  const r = ready ? rows.find((x) => x.group === product.group) : undefined;
  if (!r) return null;
  return (
    <Link href="/mandi" className="mt-3 flex items-center gap-3 rounded-2xl bg-kart-offwhite px-3.5 py-2.5 text-sm hover:bg-kart-mint">
      <span className="text-2xl">📊</span>
      <span className="min-w-0 flex-1">
        <b>{t("Today's mandi rate")}: {rupee(r.today)}/{t("kg")}</b>
        <span className="block text-kart-muted">{t("Our price works out to {price} per kg", { price: rupee(r.kartKg) })}</span>
      </span>
      <span aria-hidden>›</span>
    </Link>
  );
}
