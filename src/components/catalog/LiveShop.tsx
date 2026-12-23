"use client";

// Shop sections that follow what the store sells right now. The pages themselves are made
// before anyone knows the store's products, so these fill in once the list has loaded.
import Link from "next/link";
import { useMemo } from "react";
import { FilterBar, FilteredGrid, useFilters } from "@/components/catalog/Filters";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { ProductRow } from "@/components/catalog/ProductRow";
import { allProducts, baseCatalogue, brandSlug, brandsIn, discountOf, onePerGroup } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { useCatalogVersion, useShopState } from "@/lib/store/catalog-admin";
import type { Product } from "@/lib/types";

/** Everything on sale. The first render matches the server's. */
export function useProducts(): Product[] {
  const v = useCatalogVersion();
  return v ? allProducts() : baseCatalogue;
}

export type ProductPick = {
  category?: string;
  subcategories?: string[]; // shown in this order
  tag?: string;
  minOff?: number; // percent below the MRP
  groups?: string[]; // these items, in this order
};

export function pickProducts(all: Product[], pick: ProductPick): Product[] {
  let list = all.filter(
    (p) =>
      (!pick.category || p.category === pick.category) &&
      (!pick.tag || p.tags?.includes(pick.tag)) &&
      (!pick.minOff || discountOf(p) >= pick.minOff),
  );
  if (pick.subcategories) list = pick.subcategories.flatMap((s) => list.filter((p) => p.subcategory === s));
  if (pick.groups) list = pick.groups.flatMap((g) => list.filter((p) => p.group === g));
  return onePerGroup(list);
}

/** A row of product cards; not there at all while the store has nothing for it. */
export function LiveRow({ pick, ...row }: { title: string; pick: ProductPick; href?: string; extra?: React.ReactNode }) {
  return <ProductRow {...row} products={pickProducts(useProducts(), pick)} />;
}

export function LiveGrid({ pick }: { pick: ProductPick }) {
  const list = pickProducts(useProducts(), pick);
  return list.length ? <ProductGrid products={list} /> : <SoonNote always />;
}

/**
 * Says why there is nothing to buy: still loading, no products yet, or no answer from the server.
 * `sells`: the server already knows the store has products, so no space is kept while they load.
 */
export function SoonNote({ always = false, sells = false }: { always?: boolean; sells?: boolean }) {
  const state = useShopState();
  const t = useT();
  const loading = state === "loading";
  if ((state === "ready" && !always) || (loading && sells)) return null;
  const failed = state === "failed";
  return (
    // While loading, the same box with its words hidden: the page below doesn't jump when the answer comes.
    <div
      role="status"
      aria-label={loading ? t("Loading") : undefined}
      className={`mt-7 flex items-center gap-4 rounded-3xl border p-5 ${loading ? "animate-pulse border-kart-offwhite bg-kart-offwhite" : "border-kart-line bg-kart-mint"}`}
    >
      <span className={`text-5xl ${loading ? "invisible" : ""}`} aria-hidden>{failed ? "📶" : "🧺"}</span>
      <div className={loading ? "invisible" : ""}>
        <p className="text-lg font-extrabold text-kart-green-deep">{t(failed ? "Can't load the products" : "Products are coming soon")}</p>
        <p className="text-sm text-kart-muted">
          {t(failed ? "Trying again by itself. Please wait a moment." : "We're filling our shelves. Please check again soon.")}
        </p>
      </div>
    </div>
  );
}

export function BrandRow({ limit = 12 }: { limit?: number }) {
  const brands = brandsIn(useProducts()).slice(0, limit);
  const t = useT();
  if (!brands.length) return null;
  return (
    <section className="mt-9">
      <h2 className="mb-3.5 text-xl font-bold tracking-tight">{t("Shop by brand")}</h2>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {brands.map((b) => (
          <Link key={b.brand} href={`/brand/${brandSlug(b.brand)}`} className="flex w-24 shrink-0 flex-col items-center gap-1.5 text-center text-xs font-semibold">
            <span className="grid size-20 place-items-center rounded-full border border-kart-line bg-white text-3xl shadow-kart">{b.icon}</span>
            {t(b.brand)}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function BrandStore({ slug }: { slug: string }) {
  const all = useProducts();
  const state = useShopState();
  const t = useT();
  const b = useMemo(() => brandsIn(all).find((x) => brandSlug(x.brand) === slug), [all, slug]);
  const items = useMemo(() => (b ? onePerGroup(all.filter((p) => p.brand === b.brand)) : []), [all, b]);
  const list = useFilters(items);
  if (!b) return state === "ready" ? <SoonNote always /> : <SoonNote />;
  return (
    <div className="mt-5">
      <div className="mb-5 flex items-center gap-4 rounded-3xl bg-kart-mint p-5">
        <span className="grid size-16 place-items-center rounded-2xl bg-white text-4xl shadow-kart">{b.icon}</span>
        <div>
          <p className="text-xs font-bold text-kart-green-dark">{t("Brand store")}</p>
          <h1 className="text-2xl font-extrabold">{b.brand}</h1>
          <p className="text-sm text-kart-muted">{t("{n} products", { n: items.length })}</p>
        </div>
      </div>
      <FilterBar state={list} className="mb-4" />
      <FilteredGrid state={list} />
    </div>
  );
}
