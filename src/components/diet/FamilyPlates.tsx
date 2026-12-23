"use client";

import { useState } from "react";
import { SoonNote, useProducts } from "@/components/catalog/LiveShop";
import { VegMark } from "@/components/recipes/RecipeCard";
import { kitBySlug } from "@/lib/data/recipes";
import { kitFit, MAX_DISHES, MAX_PLATES, PLATE_KINDS, plateChoices, plateKind, platesList, suggestDishes, type Plate } from "@/lib/diet-plan";
import { useT } from "@/lib/i18n";
import { NOT_MEDICAL } from "@/lib/nutrition";
import { toggled, useDiet, useDietReady } from "@/lib/store/diet";
import { BuyList } from "./BuyList";
import { NeedChips } from "./NeedChips";

export function FamilyPlates() {
  const t = useT();
  const ready = useDietReady();
  const all = useProducts();
  const { plates, addPlate } = useDiet();
  if (!ready) return <div className="h-72 rounded-3xl bg-kart-offwhite" aria-hidden />;
  const items = platesList(plates, all);
  return (
    <div className="pb-28">
      <section className="rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
        <h2 className="font-extrabold">{t("Who is eating?")}</h2>
        <p className="mb-3 text-sm text-kart-muted">{t("Add a plate for each person. Everything comes in one order.")}</p>
        <div className="flex flex-wrap gap-2">
          {PLATE_KINDS.map((k) => (
            <button key={k.id} type="button" disabled={plates.length >= MAX_PLATES} onClick={() => addPlate(k.id)} className="rounded-xl border-[1.5px] border-kart-green bg-white px-4 py-2.5 font-bold text-kart-green-dark hover:bg-kart-mint disabled:opacity-40">
              + {k.icon} {t(k.label)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs text-kart-muted">🔒 {t("Kept only on this phone. The store, shops and riders never see it. Logging out erases it.")}</p>
      </section>
      {!all.length && <SoonNote always />}
      <div className="mt-4 grid items-start gap-3 lg:grid-cols-2">
        {plates.map((p) => <PlateCard key={p.id} plate={p} />)}
      </div>
      {plates.length > 0 && <BuyList key={plates.map((p) => p.dishes.join()).join("|")} items={items} title="One shopping list for everyone" />}
      {plates.length > 0 && <p className="mt-4 text-xs text-kart-muted">{t(NOT_MEDICAL)}</p>}
    </div>
  );
}

function PlateCard({ plate }: { plate: Plate }) {
  const t = useT();
  const all = useProducts();
  const { editPlate, removePlate } = useDiet();
  const [turn, setTurn] = useState(0);
  const kind = plateKind(plate.kind);
  const choices = plateChoices(plate, all).filter((k) => !plate.dishes.includes(k.slug));
  const suggest = () => {
    editPlate(plate.id, { dishes: suggestDishes(plate, turn, all) });
    setTurn(turn + 1);
  };
  return (
    <section className="min-w-0 rounded-3xl border border-kart-line bg-white p-4">
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-kart-mint text-2xl" aria-hidden>{kind.icon}</span>
        <input
          aria-label={t("Name")}
          placeholder={t(kind.label)}
          maxLength={30}
          value={plate.name}
          onChange={(e) => editPlate(plate.id, { name: e.target.value })}
          className="h-11 min-w-0 flex-1 rounded-xl border border-kart-line px-3 font-bold outline-none focus:border-kart-green"
        />
        <button type="button" aria-label={t("Remove this plate")} onClick={() => removePlate(plate.id)} className="grid size-9 place-items-center rounded-full bg-kart-offwhite text-xl">×</button>
      </div>
      <p className="mt-3 mb-1.5 text-sm font-bold">{t("Food needs")}</p>
      <NeedChips small value={plate.needs} onToggle={(n) => editPlate(plate.id, { needs: toggled(plate.needs, n) })} />
      {plate.needs.includes("low-sugar") && <p className="mt-2 text-xs text-kart-muted">{t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}</p>}
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm font-bold">{t("Dishes")}</p>
        {choices.length + plate.dishes.length > 0 && <button type="button" onClick={suggest} className="text-sm font-bold text-kart-green">✨ {t(plate.dishes.length ? "Choose others for me" : "Choose for me")}</button>}
      </div>
      <ul className="mt-1.5 grid gap-2">
        {plate.dishes.flatMap((s) => kitBySlug(s) ?? []).map((k) => {
          const { fit, no, unknown } = kitFit(k, plate.needs, all);
          return (
            <li key={k.slug} className="rounded-xl bg-kart-offwhite p-2.5 text-sm">
              <div className="flex items-center gap-2">
                <VegMark veg={k.veg} />
                <b className="min-w-0 flex-1">{k.icon} {t(k.name)}</b>
                <button type="button" aria-label={t("Remove {name}", { name: t(k.name) })} onClick={() => editPlate(plate.id, { dishes: plate.dishes.filter((x) => x !== k.slug) })} className="px-1.5 text-lg text-kart-muted">×</button>
              </div>
              {plate.needs.length > 0 && fit === "yes" && <p className="mt-1 text-xs font-bold text-kart-green-dark">✓ {t("Every ingredient fits, by its packet")}</p>}
              {fit === "no" && <p className="mt-1 text-xs font-bold text-red-700">✕ {t("Doesn't fit")}{no.length > 0 && `: ${no.map((p) => t(p.name)).join(", ")}`}</p>}
              {unknown.length > 0 && <p className="mt-1 text-xs text-kart-muted">? {t("Not known")}: {unknown.map((p) => t(p.name)).join(", ")}</p>}
            </li>
          );
        })}
      </ul>
      {choices.length > 0 && plate.dishes.length < MAX_DISHES && (
        <select aria-label={t("Add a dish")} value="" onChange={(e) => editPlate(plate.id, { dishes: [...plate.dishes, e.target.value] })} className="mt-2 h-11 w-full rounded-xl border border-kart-line bg-white px-2 text-sm font-semibold">
          <option value="" disabled>+ {t("Add a dish")}</option>
          {choices.map((k) => <option key={k.slug} value={k.slug}>{k.icon} {t(k.name)}</option>)}
        </select>
      )}
      {!choices.length && !plate.dishes.length && all.length > 0 && <p className="text-sm text-kart-muted">{t("No dish from our shop fits these food needs.")}</p>}
    </section>
  );
}
