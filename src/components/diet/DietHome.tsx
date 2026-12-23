"use client";

import Link from "next/link";
import { BoxCard } from "@/components/boxes/BoxCard";
import { useBoxes } from "@/components/boxes/useBoxes";
import { FilterBar, FilteredGrid, useFilters } from "@/components/catalog/Filters";
import { SoonNote, useProducts } from "@/components/catalog/LiveShop";
import { onePerGroup } from "@/lib/api";
import { useMemo } from "react";
import { fitsAll, NOT_MEDICAL } from "@/lib/nutrition";
import { useT } from "@/lib/i18n";
import { useDiet, useDietReady, useNeeds } from "@/lib/store/diet";
import { NeedChips } from "./NeedChips";
import { isFood } from "@/lib/is-food";

const LINKS = [
  ["/diet/week", "🗓️", "Weekly diet basket", "Choose a goal and a budget. Get 7 days of Telugu meals and the shopping list."],
  ["/diet/plates", "👨‍👩‍👧", "Family plates", "Food for a parent, a child and a gym-goer in one order."],
  ["/gym", "💪", "Gym food", "Cheapest protein and ready packs."],
];

/** My food needs: pick them once and every product says whether it fits. */
export function DietHome() {
  const t = useT();
  const ready = useDietReady();
  const { toggleNeed, clear } = useDiet();
  const needs = useNeeds();
  const boxes = useBoxes("diet"); // made by the admin
  const plates = useDiet((s) => s.plates.length);
  return (
    <div className="pb-10">
      <section className="rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
        <h2 className="text-lg font-extrabold">{t("My food needs")}</h2>
        <p className="mb-3 text-sm text-kart-muted">{t("Pick what you need. Each product then says if it fits, going only by its packet.")}</p>
        {ready ? <NeedChips value={needs} onToggle={toggleNeed} /> : <div className="h-11" aria-hidden />}
        <p className="mt-3 text-xs text-kart-muted">🔒 {t("Kept only on this phone. The store, shops and riders never see it. Logging out erases it.")}</p>
        {ready && (needs.length > 0 || plates > 0) && (
          <button type="button" onClick={clear} className="mt-2 text-sm font-bold text-red-700">{t("Erase my food needs and plates")}</button>
        )}
      </section>
      <p className="mt-3 rounded-2xl bg-amber-50 p-3.5 text-sm text-amber-900">⚠️ {t(NOT_MEDICAL)}{needs.includes("low-sugar") && ` ${t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}`}</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {LINKS.map(([href, icon, title, text]) => (
          <Link key={href} href={href} className="flex items-start gap-3 rounded-2xl border border-kart-line bg-white p-4 hover:border-kart-green">
            <span className="text-3xl" aria-hidden>{icon}</span>
            <span>
              <b className="block">{t(title)} ›</b>
              <span className="text-sm text-kart-muted">{t(text)}</span>
            </span>
          </Link>
        ))}
      </div>

      {boxes.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-xl font-bold">{t("Ready boxes")}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{boxes.map((b) => <BoxCard key={b.id} box={b} />)}</div>
        </section>
      )}

      {needs.length > 0 && <Fitting />}
    </div>
  );
}

function Fitting() {
  const t = useT();
  const all = useProducts();
  const needs = useNeeds();
  const food = useMemo(() => onePerGroup(all.filter(isFood)), [all]);
  const fit = useMemo(() => food.filter((p) => fitsAll(needs, p).fit === "yes"), [food, needs]);
  const unknown = food.filter((p) => fitsAll(needs, p).fit === "unknown").length;
  const list = useFilters(fit);
  return (
    <section className="mt-8">
      <h2 className="text-xl font-bold">{t("Food that fits")} <span className="text-sm font-medium text-kart-muted">{t("{n} items", { n: fit.length })}</span></h2>
      {unknown > 0 && <p className="text-sm text-kart-muted">{t("{n} more items are not shown, because we don't know their packet facts yet.", { n: unknown })}</p>}
      <FilterBar state={list} className="my-3" />
      {fit.length ? <FilteredGrid state={list} /> : food.length ? <p className="rounded-2xl bg-kart-offwhite p-5 text-center text-kart-muted">{t("Nothing in the shop is known to fit all of these yet.")}</p> : <SoonNote always />}
    </section>
  );
}
