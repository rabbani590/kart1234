"use client";

// The shopping list of a plan: tick what to buy, then everything goes into one cart.
import Link from "next/link";
import { useState } from "react";
import { useAddKit } from "@/components/recipes/useAddKit";
import type { GroceryItem } from "@/lib/diet-plan";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";

export function BuyList({ items, title, note }: { items: GroceryItem[]; title: string; note?: string }) {
  const t = useT();
  const unit = useUnit();
  const addKit = useAddKit();
  const [skip, setSkip] = useState<Record<number, boolean>>({}); // product id -> unticked
  const [added, setAdded] = useState<string | null>(null);
  const ticked = (i: GroceryItem) => (i.product.id in skip ? !skip[i.product.id] : !i.optional);
  const chosen = items.filter(ticked);
  const total = chosen.reduce((n, i) => n + i.product.price * i.qty, 0);
  if (!items.length) return null;
  return (
    <section className="mt-6 rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
      <h2 className="text-xl font-extrabold">🛒 {t(title)}</h2>
      <p className="text-sm text-kart-muted">{note ?? t("Untick what you already have at home.")}</p>
      <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
        {items.map((i) => (
          <li key={i.product.id} className="flex items-center gap-3 border-b border-kart-line py-2">
            <input
              type="checkbox"
              checked={ticked(i)}
              onChange={(e) => {
                setSkip((s) => ({ ...s, [i.product.id]: !e.target.checked }));
                setAdded(null);
              }}
              aria-label={t(i.product.name)}
              className="size-5 accent-kart-green"
            />
            <span className="text-2xl" aria-hidden>{i.product.icon}</span>
            <span className={`min-w-0 flex-1 text-sm ${ticked(i) ? "" : "text-kart-muted line-through"}`}>
              <b className="block truncate">{t(i.product.name)}</b>
              <span className="text-xs text-kart-muted">{i.qty} × {unit(i.product.unit)}</span>
            </span>
            <span className="text-sm font-bold">{rupee(i.product.price * i.qty)}</span>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-20 z-10 mt-4 flex items-center gap-3 rounded-2xl bg-kart-ink p-3 text-white md:bottom-4">
        <span className="flex-1 text-sm">
          <b className="block text-base">{rupee(total)}</b>
          {t("{n} items", { n: chosen.length })}
        </span>
        <button
          type="button"
          disabled={!chosen.length}
          onClick={() => {
            const { added: n, out } = addKit(chosen.map((i) => ({ id: i.product.id, qty: i.qty })));
            setAdded(out.length ? t("{n} items added. {m} are out of stock.", { n, m: out.length }) : t("{n} items added to your cart.", { n }));
          }}
          className="rounded-xl bg-kart-lime px-4 py-2.5 font-bold text-kart-green-deep disabled:opacity-50"
        >
          {t("Add all to cart")}
        </button>
      </div>
      {added && (
        <p className="mt-3 rounded-2xl bg-kart-mint p-3 text-center font-semibold text-kart-green-deep" role="status">
          ✅ {added} <Link href="/cart" className="underline">{t("View cart")}</Link>
        </p>
      )}
    </section>
  );
}
