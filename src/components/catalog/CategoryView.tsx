"use client";

import Link from "next/link";
import { useState } from "react";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { sortProducts } from "@/lib/api";
import type { Category, Product, SortKey } from "@/lib/types";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "relevance", label: "Relevance" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "discount", label: "Discount" },
];

// Category listing: sub-category sidebar (chips on mobile), sort, product grid.
export function CategoryView({
  category,
  products,
  allCategories,
}: {
  category: Category;
  products: Product[];
  allCategories: Category[];
}) {
  const [sub, setSub] = useState<string>("All");
  const [sort, setSort] = useState<SortKey>("relevance");

  const subs = ["All", ...category.subcategories];
  const shown = sortProducts(sub === "All" ? products : products.filter((p) => p.subcategory === sub), sort);

  return (
    <div className="mt-4">
      {/* Other categories strip */}
      <nav aria-label="Categories" className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        {allCategories.map((c) => (
          <Link
            key={c.slug}
            href={`/c/${c.slug}`}
            className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-semibold ${
              c.slug === category.slug
                ? "border-kart-green bg-kart-green text-white"
                : "border-kart-line bg-white hover:border-kart-green"
            }`}
          >
            {c.icon} {c.name}
          </Link>
        ))}
      </nav>

      <div className="flex gap-5">
        {/* Sidebar on desktop */}
        <aside className="hidden w-52 shrink-0 md:block">
          <ul className="sticky top-24 overflow-hidden rounded-2xl border border-kart-line">
            {subs.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setSub(s)}
                  className={`w-full border-l-4 px-4 py-3 text-left text-sm font-semibold ${
                    sub === s
                      ? "border-kart-green bg-kart-mint text-kart-green-dark"
                      : "border-transparent hover:bg-kart-offwhite"
                  }`}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              {sub === "All" ? category.name : sub}
              <span className="ml-2 text-sm font-medium text-kart-muted">{shown.length} items</span>
            </h1>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-kart-muted">Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="h-10 rounded-lg border border-kart-line bg-white px-3 text-base font-semibold outline-none focus:border-kart-green"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Sub-category chips on mobile */}
          <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:hidden">
            {subs.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSub(s)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold ${
                  sub === s ? "bg-kart-green-deep text-white" : "bg-kart-mint text-kart-green-deep"
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <ProductGrid products={shown} cols={5} />
        </div>
      </div>
    </div>
  );
}
