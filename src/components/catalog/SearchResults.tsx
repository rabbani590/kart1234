"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { FilterBar, FilteredGrid, useFilters } from "@/components/catalog/Filters";
import { searchProducts } from "@/lib/api";
import { ShopMatches } from "@/components/shops/ShopMatches";
import { SoonNote } from "@/components/catalog/LiveShop";
import { useCatalogVersion, useShopState } from "@/lib/store/catalog-admin";
import { useT } from "@/lib/i18n";

const TRENDING = ["milk", "bread", "eggs", "banana", "atta", "chips", "paneer", "chicken"];

export function SearchResults() {
  const q = useSearchParams().get("q") ?? "";
  const t = useT();
  const v = useCatalogVersion(); // re-run with the admin's added and edited products
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const results = useMemo(() => searchProducts(q), [q, v]);
  const list = useFilters(results);
  const state = useShopState();

  if (!q.trim()) {
    return (
      <section className="mt-6">
        <Link
          href="/scan-list"
          className="mb-6 flex items-center gap-3 rounded-2xl border border-kart-green/30 bg-kart-mint px-4 py-3"
        >
          <span className="text-2xl">📷</span>
          <span className="min-w-0 flex-1 leading-tight">
            <b className="block text-kart-green-deep">{t("Got a written list? Snap it")}</b>
            <span className="text-xs text-kart-muted">{t("Pakkinti AI reads your list and adds every item")}</span>
          </span>
          <span aria-hidden className="text-kart-green">›</span>
        </Link>
        <h1 className="mb-3 text-xl font-bold">{t("Trending searches")}</h1>
        <div className="flex flex-wrap gap-2">
          {TRENDING.map((w) => (
            <Link
              key={w}
              href={`/search?q=${w}`}
              className="rounded-full border border-kart-line px-4 py-2 text-sm font-semibold hover:border-kart-green hover:text-kart-green"
            >
              🔍 {t(w)}
            </Link>
          ))}
        </div>
      </section>
    );
  }

  if (state !== "ready") return <SoonNote />;

  return (
    <section className="mt-6">
      <h1 className="mb-4 text-xl font-bold">
        {t("Results for “{q}”", { q: q.trim() })}{" "}
        <span className="text-sm font-medium text-kart-muted">{t("{n} items", { n: list.shown.length })}</span>
      </h1>
      <ShopMatches q={q.trim()} />
      {results.length ? (
        <>
          <FilterBar state={list} className="mb-4" />
          <FilteredGrid state={list} />
        </>
      ) : (
        <div className="py-12 text-center">
          <div className="text-6xl">🔍</div>
          <p className="mt-3 font-bold">{t("No results for “{q}”", { q: q.trim() })}</p>
          <p className="text-kart-muted">{t("Try a different word, like “milk” or “rice”.")}</p>
          <Link href="/scan-list" className="mt-4 inline-block rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white">
            📷 {t("Snap your shopping list")}
          </Link>
        </div>
      )}
    </section>
  );
}
