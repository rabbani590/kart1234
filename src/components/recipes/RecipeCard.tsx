"use client";

import Link from "next/link";
import { useState } from "react";
import type { Kit } from "@/lib/data/recipes";
import { kitGaps, kitItems, itemsTotal } from "@/lib/recipes";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useProducts } from "@/components/catalog/LiveShop";
import { useAddKit } from "@/components/recipes/useAddKit";
import { RECIPE_VIDEOS } from "@/lib/data/recipe-videos";

export function VegMark({ veg, className = "" }: { veg: boolean; className?: string }) {
  const t = useT();
  return (
    <span
      title={t(veg ? "Veg" : "Non-veg")}
      role="img"
      aria-label={t(veg ? "Veg" : "Non-veg")}
      className={`inline-grid size-4 shrink-0 place-items-center rounded-[3px] border-[1.5px] bg-white ${veg ? "border-green-700" : "border-red-700"} ${className}`}
    >
      <span className={`size-2 rounded-full ${veg ? "bg-green-700" : "bg-red-700"}`} />
    </span>
  );
}

const BG: Record<Kit["collection"], string> = {
  curries: "from-orange-100 to-amber-50",
  biryani: "from-yellow-100 to-orange-50",
  dal: "from-lime-100 to-yellow-50",
  tiffin: "from-sky-100 to-cyan-50",
  snacks: "from-rose-100 to-orange-50",
  drinks: "from-cyan-100 to-sky-50",
  gym: "from-emerald-100 to-sky-50",
  packs: "from-violet-100 to-pink-50",
};
export const kitBg = (k: Kit) => BG[k.collection];

// Recipe kit tile: picture, name, time and price, and a one-tap "Add kit" button.
export function RecipeCard({ kit }: { kit: Kit }) {
  const all = useProducts(); // follows the store's products and prices
  const t = useT();
  const addKit = useAddKit();
  const [done, setDone] = useState<string | null>(null);
  const items = kitItems(kit, kit.serves, all).filter((i) => !i.optional);
  const total = itemsTotal(items);
  const { missing } = kitGaps(kit, all);

  const onAdd = () => {
    const r = addKit(items);
    setDone(r.out.length ? t("{n} added, {m} out of stock", { n: r.added, m: r.out.length }) : t("Added {n} items", { n: r.added }));
    setTimeout(() => setDone(null), 2500);
  };

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-kart-line bg-white transition-shadow hover:shadow-kart">
      <Link href={`/recipes/${kit.slug}`} className={`relative grid aspect-[4/3] place-items-center bg-gradient-to-br ${kitBg(kit)} text-6xl`}>
        <span aria-hidden>{kit.icon}</span>
        <VegMark veg={kit.veg} className="absolute top-2.5 left-2.5" />
        {RECIPE_VIDEOS[kit.slug] && (
          <span className="absolute top-2 right-2 rounded-md bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">▶ {t("Video")}</span>
        )}
        {kit.minutes > 0 && (
          <span className="absolute right-2.5 bottom-2.5 rounded-md bg-white/90 px-1.5 py-0.5 text-[11px] font-bold">
            ⏱ {t("{n} min", { n: kit.minutes })}
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-2.5">
        <Link href={`/recipes/${kit.slug}`} className="flex-1">
          <h3 className="line-clamp-2 text-sm leading-snug font-bold">{t(kit.name)}</h3>
          <p className="mt-0.5 text-xs text-kart-muted">
            {/* "0 of 9 items" on every kit only looks broken, so say nothing until some are on sale */}
            {items.length > 0 && `${missing.length ? t("{n} of {m} items in our shop", { n: items.length, m: items.length + missing.length }) : t("{n} items", { n: items.length })} · `}
            {t("Serves {n}", { n: kit.serves })}
          </p>
        </Link>
        {items.length > 0 && <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-sm font-extrabold">{rupee(total)}</span>
          <button
            type="button"
            onClick={onAdd}
            className="h-8 rounded-lg border-[1.5px] border-kart-green bg-kart-mint px-2.5 text-xs font-extrabold text-kart-green hover:bg-kart-green hover:text-white"
          >
            {t("ADD KIT")}
          </button>
        </div>}
        <p aria-live="polite" className={`text-[11px] font-semibold text-kart-green-dark ${done ? "mt-1" : "h-0 overflow-hidden"}`}>
          {done ? `✓ ${done}` : ""}
        </p>
      </div>
    </article>
  );
}

export function RecipeRow({ title, kits, href, subtitle }: { title: string; kits: Kit[]; href?: string; subtitle?: string }) {
  const t = useT();
  const all = useProducts();
  kits = kits.filter((k) => kitGaps(k, all).enough);
  if (!kits.length) return null;
  return (
    <section className="mt-9">
      <div className="mb-3.5 flex items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{t(title)}</h2>
          {subtitle && <p className="text-sm text-kart-muted">{t(subtitle)}</p>}
        </div>
        {href && (
          <Link href={href} className="shrink-0 text-[15px] font-semibold text-kart-green">
            {t("See all")}
          </Link>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1">
        {kits.map((k) => (
          <div key={k.slug} className="w-40 shrink-0 snap-start sm:w-44">
            <RecipeCard kit={k} />
          </div>
        ))}
      </div>
    </section>
  );
}
