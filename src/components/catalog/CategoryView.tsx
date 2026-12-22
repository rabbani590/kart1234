"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { SoonNote } from "@/components/catalog/LiveShop";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { onePerGroup, sortProducts, subcategoryIcon } from "@/lib/api";
import { useCatalogAdmin, useLiveCategoryProducts } from "@/lib/store/catalog-admin";
import type { Category, Product, SortKey } from "@/lib/types";
import { useT } from "@/lib/i18n";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "relevance", label: "Relevance" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "discount", label: "Discount" },
];

// Category listing: sub-category sidebar (chips on mobile), sort, product grid.
export function CategoryView({
  category,
  products: baseProducts,
  allCategories,
}: {
  category: Category;
  products: Product[];
  allCategories: Category[];
}) {
  // Admin edits: new, removed and re-priced products, and added sub-categories.
  const products = onePerGroup(useLiveCategoryProducts(category.slug, baseProducts));
  const extraSubs = useCatalogAdmin((s) => s.extraSubcategories[category.slug]);
  const [picked, setSub] = useState<string | null>(null);
  const t = useT();
  // /categories links here with ?sub=… ; used until the shopper picks another.
  const urlSub = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("sub"),
    () => null,
  );
  const sub = picked ?? (urlSub && category.subcategories.includes(urlSub) ? urlSub : "All");
  const [sort, setSort] = useState<SortKey>("relevance");

  const subs = ["All", ...category.subcategories, ...(extraSubs ?? []).filter((x) => !category.subcategories.includes(x))];
  const subIcon = (s: string) =>
    s === "All" ? category.icon : (products.find((p) => p.subcategory === s)?.icon ?? subcategoryIcon(category, s));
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
            {c.icon} {t(c.name)}
          </Link>
        ))}
      </nav>

      <div className="flex gap-3 md:gap-5">
        {/* Sub-category rail: narrow icon rail on phones, list on desktop */}
        <aside className="-ml-4 w-[76px] shrink-0 md:ml-0 md:w-52">
          <ul className="no-scrollbar sticky top-[133px] max-h-[calc(100vh-150px)] overflow-y-auto border-r border-kart-line md:top-[149px] md:overflow-hidden lg:top-24 md:rounded-2xl md:border">
            {subs.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setSub(s)}
                  aria-pressed={sub === s}
                  className={`flex w-full flex-col items-center gap-1 border-r-4 px-1 py-2.5 text-center text-[11px] leading-tight font-semibold md:flex-row md:gap-2.5 md:border-r-0 md:border-l-4 md:px-4 md:py-3 md:text-left md:text-sm ${
                    sub === s
                      ? "border-kart-green bg-kart-mint text-kart-green-dark"
                      : "border-transparent hover:bg-kart-offwhite"
                  }`}
                >
                  <span className={`grid size-11 place-items-center rounded-xl text-2xl md:size-8 md:text-lg ${sub === s ? "bg-white" : "bg-kart-offwhite"}`}>
                    {subIcon(s)}
                  </span>
                  {t(s)}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-lg font-bold tracking-tight sm:text-2xl">
              {sub === "All" ? t(category.name) : t(sub)}
              {shown.length > 0 && <span className="ml-2 text-sm font-medium text-kart-muted">{t("{n} items", { n: shown.length })}</span>}
            </h1>
            {shown.length > 1 && <label className="flex items-center gap-2 text-sm">
              <span className="text-kart-muted">{t("Sort by")}</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                className="h-10 rounded-lg border border-kart-line bg-white px-3 text-base font-semibold outline-none focus:border-kart-green"
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {t(s.label)}
                  </option>
                ))}
              </select>
            </label>}
          </div>

          {shown.length ? <ProductGrid products={shown} cols={5} /> : <SoonNote always />}
        </div>
      </div>
    </div>
  );
}
