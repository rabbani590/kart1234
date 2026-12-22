"use client";

import Link from "next/link";
import { useState } from "react";
import { VegMark } from "@/components/recipes/RecipeCard";
import { useAddKit } from "@/components/recipes/useAddKit";
import { kitBySlug, KITS, type Kit } from "@/lib/data/recipes";
import { productForGroup } from "@/lib/recipes";
import { rupee } from "@/lib/format";
import { useT, useUnit } from "@/lib/i18n";
import { SoonNote } from "@/components/catalog/LiveShop";
import { useCatalogVersion } from "@/lib/store/catalog-admin";
import { DAYS, MEALS, slotKey, useMealPlan, useMealPlanHydrated, type Meal } from "@/lib/store/meal-plan";
import type { Product } from "@/lib/types";

const FOR_MEAL: Record<Meal, Kit["collection"][]> = {
  Breakfast: ["tiffin"],
  Lunch: ["dal", "curries", "biryani"],
  Dinner: ["curries", "biryani", "dal"],
};
const MEAL_ICON: Record<Meal, string> = { Breakfast: "🌅", Lunch: "☀️", Dinner: "🌙" };
type Diet = "veg" | "mixed";

const choices = (meal: Meal) => KITS.filter((k) => FOR_MEAL[meal].includes(k.collection));

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Fills the week: tiffin every morning, pappu or sambar for lunch, a curry for
// dinner, a biryani on Sunday. Mixed diet adds chicken, fish or egg twice a week.
function autoPlan(diet: Diet) {
  const veg = (k: Kit) => k.veg;
  const breakfast = shuffle(choices("Breakfast").filter(veg));
  const lunch = shuffle(KITS.filter((k) => k.collection === "dal"));
  const vegCurry = shuffle(KITS.filter((k) => k.collection === "curries" && k.veg));
  const nonVeg = shuffle(KITS.filter((k) => (k.collection === "curries" || k.collection === "biryani") && !k.veg));
  const plan: Record<string, string> = {};
  DAYS.forEach((_, d) => {
    plan[slotKey(d, "Breakfast")] = breakfast[d % breakfast.length].slug;
    plan[slotKey(d, "Lunch")] = lunch[d % lunch.length].slug;
    const meat = diet === "mixed" && (d === 2 || d === 6);
    plan[slotKey(d, "Dinner")] = meat ? nonVeg[d % nonVeg.length].slug : vegCurry[d % vegCurry.length].slug;
  });
  if (diet === "veg") plan[slotKey(6, "Lunch")] = "veg-biryani";
  return plan;
}

type ListItem = { product: Product; qty: number; optional: boolean; meals: number };

/** One grocery list for the whole week: dishes add up, pantry items are bought once. */
function groceryList(kits: Kit[], people: number): ListItem[] {
  const map = new Map<string, { scaled: number; fixed: number; optional: boolean; meals: number }>();
  for (const kit of kits) {
    const scale = people / kit.serves;
    for (const line of kit.lines) {
      const e = map.get(line.group) ?? { scaled: 0, fixed: 0, optional: true, meals: 0 };
      if (line.fixed) e.fixed = Math.max(e.fixed, line.qty);
      else e.scaled += line.qty * scale;
      e.optional &&= !!line.optional;
      e.meals++;
      map.set(line.group, e);
    }
  }
  const out: ListItem[] = [];
  for (const [group, e] of map) {
    const product = productForGroup(group);
    if (!product) continue;
    const qty = Math.max(1, Math.ceil(e.scaled - 0.01) + e.fixed);
    out.push({ product, qty: Math.min(qty, 20), optional: e.optional, meals: e.meals });
  }
  return out.sort((a, b) => a.product.category.localeCompare(b.product.category) || b.meals - a.meals);
}

export function MealPlanner() {
  const t = useT();
  const unit = useUnit();
  const ready = useMealPlanHydrated();
  const { people, plan, setPeople, setMeal, setPlan } = useMealPlan();
  const addKit = useAddKit();
  useCatalogVersion();
  const [diet, setDiet] = useState<Diet>("mixed");
  const [skip, setSkip] = useState<Record<number, boolean>>({}); // product id -> unticked
  const [added, setAdded] = useState<string | null>(null);
  if (!ready) return <div className="mt-5 h-96 rounded-3xl bg-kart-offwhite" aria-hidden />;

  const planned = Object.values(plan).map(kitBySlug).filter((k): k is Kit => !!k);
  const list = groceryList(planned, people);
  const ticked = (i: ListItem) => (i.product.id in skip ? !skip[i.product.id] : !i.optional);
  const chosen = list.filter(ticked);
  const total = chosen.reduce((n, i) => n + i.product.price * i.qty, 0);

  return (
    <div className="pb-28">
      <section className="flex flex-wrap items-center gap-3 rounded-3xl border border-kart-line bg-white p-4">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">{t("People")}</span>
          <div className="flex items-center rounded-xl border-[1.5px] border-kart-green font-bold text-kart-green-deep">
            <button type="button" aria-label={t("Fewer people")} onClick={() => setPeople(people - 1)} className="size-9">−</button>
            <span className="min-w-6 text-center">{people}</span>
            <button type="button" aria-label={t("More people")} onClick={() => setPeople(people + 1)} className="size-9">+</button>
          </div>
        </div>
        <div role="radiogroup" aria-label={t("Food")} className="flex rounded-full bg-kart-offwhite p-1 text-sm font-bold">
          {(["veg", "mixed"] as Diet[]).map((d) => (
            <button key={d} type="button" role="radio" aria-checked={diet === d} onClick={() => setDiet(d)} className={`rounded-full px-3 py-1.5 ${diet === d ? "bg-white shadow-kart" : "text-kart-muted"}`}>
              {d === "veg" ? `🟢 ${t("Veg only")}` : `🍗 ${t("Veg + non-veg")}`}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => { setPlan(autoPlan(diet)); setSkip({}); setAdded(null); }} className="rounded-xl bg-kart-green px-4 py-2.5 text-sm font-bold text-white">
          ✨ {t("Plan my week for me")}
        </button>
        {planned.length > 0 && (
          <button type="button" onClick={() => { setPlan({}); setSkip({}); }} className="text-sm font-semibold text-kart-muted">
            {t("Clear week")}
          </button>
        )}
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {DAYS.map((day, d) => (
          <section key={day} className="rounded-2xl border border-kart-line bg-white p-3">
            <h2 className="font-extrabold">{t(day)}</h2>
            <div className="mt-2 flex flex-col gap-2">
              {MEALS.map((meal) => {
                const key = slotKey(d, meal);
                const kit = plan[key] ? kitBySlug(plan[key]) : undefined;
                return (
                  <div key={meal} className="rounded-xl bg-kart-offwhite p-2">
                    <div className="flex items-center justify-between text-[12px] font-bold text-kart-muted">
                      <span>{MEAL_ICON[meal]} {t(meal)}</span>
                      {kit && <Link href={`/recipes/${kit.slug}`} className="text-kart-green">{t("Recipe")} ›</Link>}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      {kit ? <VegMark veg={kit.veg} /> : <span className="size-4" />}
                      <select
                        aria-label={`${t(day)} ${t(meal)}`}
                        value={plan[key] ?? ""}
                        onChange={(e) => { setMeal(key, e.target.value || null); setAdded(null); }}
                        className="min-w-0 flex-1 rounded-lg border border-kart-line bg-white px-1.5 py-1.5 text-sm font-semibold"
                      >
                        <option value="">{t("Not planned")}</option>
                        {choices(meal).filter((k) => diet === "mixed" || k.veg).map((k) => (
                          <option key={k.slug} value={k.slug}>{k.icon} {t(k.name)}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-6 rounded-3xl border border-kart-line bg-white p-4 sm:p-5">
        <h2 className="text-xl font-extrabold">🛒 {t("Grocery list for the week")}</h2>
        {list.length ? (
          <>
            <p className="text-sm text-kart-muted">
              {t("{meals} meals for {people} people. Untick what you already have at home.", { meals: planned.length, people })}
            </p>
            <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
              {list.map((i) => (
                <li key={i.product.id} className="flex items-center gap-3 border-b border-kart-line py-2">
                  <input
                    type="checkbox"
                    checked={ticked(i)}
                    onChange={(e) => setSkip((s) => ({ ...s, [i.product.id]: !e.target.checked }))}
                    aria-label={t(i.product.name)}
                    className="size-5 accent-kart-green"
                  />
                  <span className="text-2xl">{i.product.icon}</span>
                  <span className={`min-w-0 flex-1 text-sm ${ticked(i) ? "" : "text-kart-muted line-through"}`}>
                    <b className="block truncate">{t(i.product.name)}</b>
                    <span className="text-xs text-kart-muted">
                      {i.qty} × {unit(i.product.unit)} · {t("{n} meals", { n: i.meals })}
                    </span>
                  </span>
                  <span className="text-sm font-bold">{rupee(i.product.price * i.qty)}</span>
                </li>
              ))}
            </ul>
            <div className="sticky bottom-20 z-10 mt-4 flex items-center gap-3 rounded-2xl bg-kart-ink p-3 text-white md:bottom-4">
              <span className="flex-1 text-sm">
                <b className="block text-base">{rupee(total)}</b>
                {t("{n} items for the whole week", { n: chosen.length })}
              </span>
              <button
                type="button"
                disabled={!chosen.length}
                onClick={() => {
                  const { added: n, out } = addKit(chosen.map((i) => ({ id: i.product.id, qty: i.qty })));
                  setAdded(out.length ? t("{n} items added. {m} are out of stock.", { n, m: out.length }) : t("{n} items added to your cart.", { n }));
                }}
                className="rounded-xl bg-kart-lime px-4 py-2.5 font-bold text-kart-green-deep disabled:opacity-50"
              >
                {t("Add all to cart")}
              </button>
            </div>
            {added && (
              <p className="mt-3 rounded-2xl bg-kart-mint p-3 text-center font-semibold text-kart-green-deep" role="status">
                ✅ {added} <Link href="/cart" className="underline">{t("View cart")}</Link>
              </p>
            )}
          </>
        ) : planned.length ? (
          <SoonNote always />
        ) : (
          <p className="mt-2 text-kart-muted">{t("Pick a few meals above, or tap “Plan my week for me”. Your grocery list appears here.")}</p>
        )}
      </section>
    </div>
  );
}
