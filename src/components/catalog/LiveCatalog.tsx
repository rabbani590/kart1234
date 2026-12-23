"use client";

// Shop views for what the store admin changed in this browser (see src/lib/store/catalog-admin.ts):
// products and categories they added, which the static pages cannot know about.
import Link from "next/link";
import { DeliveryMinutes } from "@/components/location/DeliveryMinutes";
import { CategoryView } from "@/components/catalog/CategoryView";
import { PriceBlock } from "@/components/catalog/PriceBlock";
import { AddToCart } from "@/components/ui/AddToCart";
import { RecentlyViewed } from "@/components/catalog/RecentlyViewed";
import { PacketFacts } from "@/components/diet/PacketFacts";
import { ProductRow } from "@/components/catalog/ProductRow";
import { SoonNote } from "@/components/catalog/LiveShop";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { ReviewList } from "@/components/reviews/ReviewList";
import { ProductRating } from "@/components/reviews/Stars";
import { allProducts, onePerGroup, productById, variantsOf } from "@/lib/api";
import { KITS } from "@/lib/data/recipes";
import { rupee } from "@/lib/format";
import { adminCategories, useCatalogAdmin, useCatalogHydrated, useCatalogVersion, useShopState } from "@/lib/store/catalog-admin";
import type { Category } from "@/lib/types";
import { useT, useUnit } from "@/lib/i18n";

// A product's name, following the admin's edits.
export function LiveName({ id, name }: { id: number; name: string }) {
  const t = useT();
  const v = useCatalogVersion();
  return <>{t((v && productById(id)?.name) || name)}</>;
}

function Missing({ what }: { what: string }) {
  const t = useT();
  return (
    <div className="mx-auto my-16 max-w-md rounded-3xl bg-kart-offwhite px-6 py-12 text-center">
      <div className="text-6xl">🔍</div>
      <b className="mt-2 block text-lg">{t(what)}</b>
      <Link href="/" className="mt-5 inline-block rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark">
        {t("Start shopping")}
      </Link>
    </div>
  );
}

const Loading = () => <div className="mx-auto mt-6 h-72 max-w-3xl animate-pulse rounded-3xl bg-kart-offwhite" />;

export function AdminProductView({ slug }: { slug: string }) {
  const ready = useCatalogHydrated();
  useCatalogVersion();
  const t = useT();
  const unit = useUnit();
  const state = useShopState();
  if (!ready) return <Loading />;
  const p = allProducts().find((x) => x.slug === slug);
  if (!p) return state === "loading" || state === "failed" ? <SoonNote /> : <Missing what="This product isn't available" />;
  const sizes = variantsOf(p);
  const similar = onePerGroup(allProducts().filter((x) => x.category === p.category && x.group !== p.group)).slice(0, 12);
  const cookWith = KITS.filter((k) => k.lines.some((l) => l.group === p.group)).slice(0, 10);
  return (
    <>
    <div className="mt-4 grid gap-8 md:grid-cols-2">
      <div className="grid aspect-square place-items-center rounded-3xl border border-kart-line bg-kart-offwhite text-[160px]">
        <span aria-hidden>{p.icon}</span>
      </div>
      <div>
        <DeliveryMinutes className="text-xs" />
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{t(p.name)}</h1>
        <p className="mt-1 text-kart-muted">
          {t(p.brand)} · {unit(p.unit)}
          <ProductRating p={p} className="ml-2" />
        </p>
        {sizes.length > 1 && (
          <div className="mt-5">
            <p className="mb-2 text-sm font-bold">{t("Pack size")}</p>
            <div className="flex flex-wrap gap-2.5">
              {sizes.map((v) => (
                <Link
                  key={v.id}
                  href={`/p/${v.slug}`}
                  aria-current={v.id === p.id ? "page" : undefined}
                  className={`rounded-xl border-2 px-4 py-2.5 text-sm ${v.id === p.id ? "border-kart-green bg-kart-mint" : "border-kart-line hover:border-kart-green"}`}
                >
                  <b className="block">{unit(v.unit)}</b>
                  {rupee(v.price)}
                </Link>
              ))}
            </div>
          </div>
        )}
        <div className="mt-6 flex items-center justify-between gap-4 rounded-2xl border border-kart-line p-4">
          <div>
            <PriceBlock id={p.id} price={p.price} mrp={p.mrp} large />
            <p className="mt-1 text-xs text-kart-muted">{t("Inclusive of all taxes")}</p>
          </div>
          <AddToCart id={p.id} size="lg" />
        </div>
        {p.description && (
          <section className="mt-6">
            <h2 className="mb-2 font-bold">{t("Product details")}</h2>
            <p className="text-kart-muted">{t(p.description)}</p>
          </section>
        )}
        <PacketFacts product={p} />
      </div>
    </div>
    <ReviewList kind="product" id={p.id} />
    <RecipeRow title="Recipes with this item" kits={cookWith} href="/recipes" />
    <ProductRow title="You might also like" products={similar} href={`/c/${p.category}`} />
    <RecentlyViewed current={p.id} />
    </>
  );
}

export function AdminCategoryView({ slug, allCategories }: { slug: string; allCategories: Category[] }) {
  const ready = useCatalogHydrated();
  const data = useCatalogAdmin();
  if (!ready) return <Loading />;
  const cats = adminCategories(data);
  const cat = cats.find((c) => c.slug === slug);
  if (!cat) return <Missing what="This category isn't available" />;
  return <CategoryView category={cat} products={[]} allCategories={cats.length > allCategories.length ? cats : allCategories} />;
}

// Categories the admin added, at the end of the All categories page.
export function ExtraCategories() {
  const ready = useCatalogHydrated();
  const extra = useCatalogAdmin((s) => s.extraCategories);
  const t = useT();
  if (!ready || !extra.length) return null;
  return (
    <>
      {extra.map((c) => (
        <section key={c.slug}>
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">
              {c.icon} {t(c.name)}
            </h2>
            <Link href={`/c/${c.slug}`} className="text-sm font-semibold text-kart-green">
              {t("See all")}
            </Link>
          </div>
        </section>
      ))}
    </>
  );
}
