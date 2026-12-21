"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { searchProducts } from "@/lib/api";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { useT } from "@/lib/i18n";

const TRENDING = ["milk", "bread", "eggs", "banana", "atta", "chips", "paneer", "chicken"];

export function SearchResults() {
  const q = useSearchParams().get("q") ?? "";
  const t = useT();
  useCatalogVersion(); // re-run with the admin's added and edited products
  const results = searchProducts(q);

  if (!q.trim()) {
    return (
      <section className="mt-6">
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

  return (
    <section className="mt-6">
      <h1 className="mb-4 text-xl font-bold">
        {t("Results for “{q}”", { q: q.trim() })}{" "}
        <span className="text-sm font-medium text-kart-muted">{t("{n} items", { n: results.length })}</span>
      </h1>
      {results.length ? (
        <ProductGrid products={results} />
      ) : (
        <div className="py-12 text-center">
          <div className="text-6xl">🔍</div>
          <p className="mt-3 font-bold">{t("No results for “{q}”", { q: q.trim() })}</p>
          <p className="text-kart-muted">{t("Try a different word, like “milk” or “rice”.")}</p>
        </div>
      )}
    </section>
  );
}
