"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BoxCard } from "@/components/boxes/BoxCard";
import { useBoxes } from "@/components/boxes/useBoxes";
import { SoonNote, useProducts } from "@/components/catalog/LiveShop";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { isFood } from "@/lib/is-food";
import { RecipeRow } from "@/components/recipes/RecipeCard";
import { kitsIn } from "@/lib/data/recipes";
import { inPack, NOT_MEDICAL, proteinPer10 } from "@/lib/nutrition";
import { useT } from "@/lib/i18n";
import { GymCode } from "./GymCode";

const SHOWN = 24;

export function GymHome() {
  const t = useT();
  const all = useProducts();
  const boxes = useBoxes("gym"); // made by the admin
  // Every pack size counts here: a bigger pack is often the cheaper protein. One card per item.
  const best = useMemo(() => {
    const seen = new Set<string>();
    return all
      .filter((p) => isFood(p) && (inPack(p, "protein") ?? 0) > 0)
      .sort((a, b) => proteinPer10(b)! - proteinPer10(a)!)
      .filter((p) => !seen.has(p.group) && seen.add(p.group))
      .slice(0, SHOWN);
  }, [all]);
  return (
    <div className="pb-10">
      <GymCode />
      <RecipeRow title="Gym packs" subtitle="Ready baskets for one person for a week" kits={kitsIn("gym")} href="/recipes?c=gym" />
      {boxes.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-3 text-xl font-bold tracking-tight">{t("Ready boxes")}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{boxes.map((b) => <BoxCard key={b.id} box={b} />)}</div>
        </section>
      )}
      <section className="mt-9">
        <h2 className="text-xl font-bold tracking-tight">{t("Cheapest protein first")}</h2>
        <p className="mb-3 text-sm text-kart-muted">{t("Grams of protein you get for ₹10, worked out from the packet and today's price.")}</p>
        {best.length ? <ProductGrid products={best} protein /> : all.length ? <p className="rounded-2xl bg-kart-offwhite p-5 text-center text-kart-muted">{t("We are still typing in the packet facts. Please look again soon.")}</p> : <SoonNote always />}
      </section>
      <Link href="/daily" className="mt-6 flex items-center gap-3 rounded-2xl border border-kart-line p-4 font-semibold hover:border-kart-green">
        <span className="text-2xl" aria-hidden>🥛</span> {t("Get milk, eggs or curd at your door every morning")} <span className="ml-auto text-kart-green">›</span>
      </Link>
      <Link href="/diet" className="mt-3 flex items-center gap-3 rounded-2xl border border-kart-line p-4 font-semibold hover:border-kart-green">
        <span className="text-2xl" aria-hidden>🥗</span> {t("Set your food needs, or make a weekly diet basket")} <span className="ml-auto text-kart-green">›</span>
      </Link>
      <p className="mt-4 text-xs text-kart-muted">{t(NOT_MEDICAL)}</p>
    </div>
  );
}
