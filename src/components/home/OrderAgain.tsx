"use client";

import Link from "next/link";
import { ProductCard } from "@/components/catalog/ProductCard";
import { productById } from "@/lib/api";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import type { Product } from "@/lib/types";
import { useT } from "@/lib/i18n";

// Products from past orders, most recent first, each shown once.
function usePastProducts(): Product[] {
  const ready = useOrdersHydrated();
  const orders = useOrders((s) => s.orders);
  if (!ready) return [];
  const seen = new Set<number>();
  const list: Product[] = [];
  for (const o of orders) {
    if (o.cancelledAt || o.shop) continue; // a local shop's items are on its own page
    for (const l of o.lines) {
      const p = productById(l.productId);
      if (p && !seen.has(p.id)) {
        seen.add(p.id);
        list.push(p);
      }
    }
  }
  return list;
}

export function OrderAgain({ variant }: { variant: "row" | "grid" }) {
  const list = usePastProducts();
  const t = useT();

  if (variant === "row") {
    if (!list.length) return null;
    return (
      <section className="mt-9 rounded-3xl bg-kart-mint p-4 sm:p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-bold tracking-tight text-kart-green-deep">{t("Order again")}</h2>
          <Link href="/order-again" className="text-[15px] font-semibold text-kart-green">
            {t("See all")}
          </Link>
        </div>
        <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:-mx-5 sm:px-5">
          {list.slice(0, 12).map((p) => (
            <div key={p.id} className="w-40 shrink-0 snap-start sm:w-44">
              <ProductCard p={p} />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!list.length) {
    return (
      <div className="py-12 text-center">
        <div className="text-6xl">🛍️</div>
        <p className="mt-3 font-bold">{t("No past orders yet")}</p>
        <p className="text-kart-muted">{t("Things you order will show up here for quick reordering.")}</p>
        <Link href="/" className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white">
          {t("Start shopping")}
        </Link>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-6">
      {list.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  );
}
