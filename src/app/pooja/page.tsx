import type { Metadata } from "next";
import Link from "next/link";
import { ProductRow } from "@/components/catalog/ProductRow";
import { FestivalBanner } from "@/components/festivals/FestivalBanner";
import { T } from "@/components/i18n/T";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { getCategory, getProducts } from "@/lib/api";
import { kitBySlug, type Kit } from "@/lib/data/recipes";

export const metadata: Metadata = {
  title: "Pooja & temple items",
  description: "Fresh flowers, coconuts, betel leaves, diyas, kumkum, vratham kits and eco clay Ganesha, delivered in minutes in Vuyyuru.",
};

const POOJA_KITS = ["pooja-essentials", "varalakshmi-vratham", "vinayaka-chavithi", "karthika-deepam", "deepavali", "dasara", "maha-shivaratri", "sri-rama-navami"];
const TEMPLE_BASKET = ["fresh-coconut", "banana-robusta", "betel-leaves-tamalapaku", "jasmine-flowers-malle-poolu", "camphor-karpooram", "agarbatti"];

export default async function PoojaPage() {
  const [cat, pooja, all] = await Promise.all([getCategory("pooja"), getProducts("pooja"), getProducts()]);
  const kits = POOJA_KITS.map(kitBySlug).filter((k): k is Kit => !!k);
  const temple = TEMPLE_BASKET.map((g) => all.find((p) => p.group === g)).filter((p) => !!p);
  return (
    <div className="mt-5">
      <div className="rounded-3xl bg-gradient-to-br from-orange-100 via-amber-50 to-rose-50 p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🪔 <T>Pooja & temple items</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>Fresh flowers every morning, coconuts, betel leaves, diyas and vratham kits. Everything for the pooja room and the temple visit.</T>
        </p>
        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
          {cat?.subcategories.map((s) => (
            <Link key={s} href={`/c/pooja?sub=${encodeURIComponent(s)}`} className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold shadow-kart">
              <T>{s}</T>
            </Link>
          ))}
        </div>
      </div>

      <FestivalBanner />

      <ProductRow title="Temple visit basket" products={temple} />
      <RecipeRow title="Vratham & festival pooja kits" subtitle="All the pooja items and the prasadam in one tap" kits={kits} href="/festivals" />
      {cat?.subcategories.map((s) => {
        const items = pooja.filter((p) => p.subcategory === s);
        return items.length ? <ProductRow key={s} title={s} products={items} href="/c/pooja" /> : null;
      })}
    </div>
  );
}
