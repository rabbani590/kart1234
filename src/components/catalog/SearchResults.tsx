"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { searchProducts } from "@/lib/api";

const TRENDING = ["milk", "bread", "eggs", "banana", "atta", "chips", "paneer", "chicken"];

export function SearchResults() {
  const q = useSearchParams().get("q") ?? "";
  const results = searchProducts(q);

  if (!q.trim()) {
    return (
      <section className="mt-6">
        <h1 className="mb-3 text-xl font-bold">Trending searches</h1>
        <div className="flex flex-wrap gap-2">
          {TRENDING.map((t) => (
            <Link
              key={t}
              href={`/search?q=${t}`}
              className="rounded-full border border-kart-line px-4 py-2 text-sm font-semibold hover:border-kart-green hover:text-kart-green"
            >
              🔍 {t}
            </Link>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="mt-6">
      <h1 className="mb-4 text-xl font-bold">
        Results for “{q.trim()}” <span className="text-sm font-medium text-kart-muted">{results.length} items</span>
      </h1>
      {results.length ? (
        <ProductGrid products={results} />
      ) : (
        <div className="py-12 text-center">
          <div className="text-6xl">🔍</div>
          <p className="mt-3 font-bold">No results for “{q.trim()}”</p>
          <p className="text-kart-muted">Try a different word, like “milk” or “rice”.</p>
        </div>
      )}
    </section>
  );
}
