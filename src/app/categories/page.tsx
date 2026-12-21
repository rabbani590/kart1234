import type { Metadata } from "next";
import Link from "next/link";
import { getCategories, getProducts } from "@/lib/api";
import { T } from "@/components/i18n/T";
import { ExtraCategories } from "@/components/catalog/LiveCatalog";

export const metadata: Metadata = { title: "All categories" };

export default async function CategoriesPage() {
  const cats = await getCategories();
  const withIcons = await Promise.all(
    cats.map(async (c) => {
      const items = await getProducts(c.slug);
      // Icon for each sub-category: its first product's picture.
      const subs = c.subcategories.map((s) => ({ name: s, icon: items.find((p) => p.subcategory === s)?.icon ?? c.icon }));
      return { ...c, subs };
    }),
  );
  return (
    <div className="mt-5">
      <h1 className="mb-5 text-2xl font-extrabold"><T>All categories</T></h1>
      <Link
        href="/recipes"
        className="mb-7 flex items-center gap-4 rounded-2xl bg-gradient-to-br from-orange-100 to-amber-50 p-4 hover:shadow-kart"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-3xl">🍛</span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold"><T>Recipes & ready kits</T></span>
          <span className="block text-sm text-kart-muted"><T>Curries, biryani, tiffin, cool drinks and party packs in one tap</T></span>
        </span>
        <span className="text-xl text-kart-green">→</span>
      </Link>
      <div className="flex flex-col gap-8">
        {withIcons.map((c) => (
          <section key={c.slug}>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-lg font-bold">
                {c.icon} <T>{c.name}</T>
              </h2>
              <Link href={`/c/${c.slug}`} className="text-sm font-semibold text-kart-green">
                <T>See all</T>
              </Link>
            </div>
            <div className="grid grid-cols-4 gap-3 sm:grid-cols-6 lg:grid-cols-8">
              {c.subs.map((s) => (
                <Link
                  key={s.name}
                  href={`/c/${c.slug}?sub=${encodeURIComponent(s.name)}`}
                  className="flex flex-col items-center gap-1.5 text-center text-xs font-semibold"
                >
                  <span className="grid aspect-square w-full place-items-center rounded-2xl bg-kart-mint text-3xl">{s.icon}</span>
                  <T>{s.name}</T>
                </Link>
              ))}
            </div>
          </section>
        ))}
        <ExtraCategories />
      </div>
    </div>
  );
}
