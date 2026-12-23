"use client";

import Link from "next/link";
import { useProducts } from "@/components/catalog/LiveShop";
import { AddToCart } from "@/components/ui/AddToCart";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { NUTRIENTS, PER_LABEL } from "@/lib/nutrition";
import { useCatalogAdmin, useCatalogVersion, availableStock } from "@/lib/store/catalog-admin";
import { useCart } from "@/lib/store/cart";
import { useNeeds } from "@/lib/store/diet";
import { useOrders } from "@/lib/store/orders";
import { swapsFor, type Swap } from "@/lib/swaps";
import type { Product } from "@/lib/types";

/** One idea for each item that has one, leaving out what is sold out or already in the cart. */
export function SwapIdeas({ products, className = "mt-4 border-t border-kart-line pt-3" }: { products: Product[]; className?: string }) {
  const all = useProducts();
  const needs = useNeeds();
  const t = useT();
  const v = useCatalogVersion();
  const stock = useCatalogAdmin((s) => s.stock);
  const orders = useOrders((s) => s.orders);
  const inCart = useCart((s) => s.items);
  const has = new Set(products.map((p) => p.id));
  const seen = new Set<number>();
  const swaps = products.flatMap((p) => {
    const s = swapsFor(p, needs, all).find((x) => !has.has(x.to.id) && !seen.has(x.to.id) && (!v || inCart[x.to.id] || availableStock(x.to.id, stock, orders) > 0));
    if (s) seen.add(s.to.id);
    return s ? [s] : [];
  });
  if (!swaps.length) return null;
  return (
    <div className={className}>
      <h3 className="font-bold">🔁 {t("You could try instead")}</h3>
      <ul className="mt-2 grid gap-3">
        {swaps.slice(0, 3).map((s) => <SwapRow key={s.from.id} s={s} />)}
      </ul>
    </div>
  );
}

function SwapRow({ s }: { s: Swap }) {
  const t = useT();
  const unit = useUnit();
  return (
    <li className="flex items-center gap-3">
      <Link href={`/p/${s.to.slug}`} className="grid size-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-2xl" aria-label={t(s.to.name)}>{s.to.icon}</Link>
      <div className="min-w-0 flex-1 text-sm">
        <p className="leading-snug">
          <b>{t(s.to.name)}</b> <span className="text-kart-muted">· {unit(s.to.unit)} · {rupee(s.to.price)}</span>
        </p>
        <p className="text-xs text-kart-muted">{t("In place of {name}.", { name: t(s.from.name) })} {t(s.note)}</p>
        {s.facts.map((f) => {
          const n = NUTRIENTS.find((x) => x.key === f.key)!;
          return (
            <p key={f.key} className="text-xs font-semibold text-kart-green-dark">
              {t(n.label)} {t(PER_LABEL[f.of])}: {f.to} {n.unit} ({t(s.from.name)}: {f.from} {n.unit})
            </p>
          );
        })}
      </div>
      <AddToCart id={s.to.id} />
    </li>
  );
}
