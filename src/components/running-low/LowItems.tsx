"use client";

import Link from "next/link";
import { useState } from "react";
import { useAddKit } from "@/components/recipes/useAddKit";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import type { LowItem } from "@/lib/running-low-client";

/** The things that are running low, with one button for all of them and an answer for each. */
export function LowItems({ items, change }: { items: LowItem[]; change: (body: object) => Promise<boolean> }) {
  const t = useT();
  const unit = useUnit();
  const addKit = useAddKit();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState("");
  const buy = items.flatMap((i) => (i.product ? [{ p: i.product, qty: i.qty }] : []));
  const answer = async (key: string, body: object) => {
    setBusy(key);
    await change(body);
    setBusy("");
  };
  return (
    <>
      <ul className="grid gap-2">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-3 rounded-2xl bg-white p-3">
            <span className="text-3xl" aria-hidden>{i.icon ?? "🛒"}</span>
            <span className="min-w-0 flex-1">
              <b className="block leading-snug">{t(i.product?.name ?? i.name)}</b>
              <span className="block text-sm text-kart-muted">
                {i.product ? `${i.qty} × ${unit(i.product.unit)} · ${rupee(i.product.price * i.qty)}` : t("Not in our shop right now")}
              </span>
              <span className="block text-sm text-kart-muted">{t("Lasts you about {n} days", { n: i.everyDays })}</span>
            </span>
            <button type="button" disabled={busy === i.key} onClick={() => void answer(i.key, { later: i.key })} className="shrink-0 rounded-xl border border-kart-line px-3 py-2.5 text-sm font-semibold disabled:opacity-50">
              {t("I still have some")}
            </button>
          </li>
        ))}
      </ul>
      {done ? (
        <div className="mt-3 flex flex-wrap items-center gap-3" role="status">
          <span className="font-bold text-kart-green-dark">✓ {t("Added to cart")}</span>
          <Link href="/cart" className="rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">{t("View cart")} ›</Link>
        </div>
      ) : buy.length > 0 && (
        <button
          type="button"
          onClick={() => {
            addKit(buy.map((x) => ({ id: x.p.id, qty: x.qty })));
            setDone(true);
          }}
          className="mt-3 w-full rounded-xl bg-kart-green px-5 py-3.5 text-base font-extrabold text-white hover:bg-kart-green-dark sm:w-auto"
        >
          {t("Add all · {amount}", { amount: rupee(buy.reduce((n, x) => n + x.p.price * x.qty, 0)) })}
        </button>
      )}
    </>
  );
}
