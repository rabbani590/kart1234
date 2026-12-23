"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SoonNote, useProducts } from "@/components/catalog/LiveShop";
import { VegMark } from "@/components/recipes/RecipeCard";
import { GOALS, kitFit, makeWeek, PLAN_MEALS, type Goal, type Staple, type WeekInput } from "@/lib/diet-plan";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { NOT_MEDICAL, type Need } from "@/lib/nutrition";
import { toggled, useNeeds } from "@/lib/store/diet";
import { DAYS } from "@/lib/store/meal-plan";
import { BuyList } from "./BuyList";
import { NeedChips } from "./NeedChips";

const BUDGETS = [700, 1000, 1500, 2000, 3000];

export function WeekBasket() {
  const t = useT();
  const all = useProducts();
  const mine = useNeeds();
  const [goal, setGoal] = useState<Goal>("everyday");
  const [budget, setBudget] = useState("1500");
  const [people, setPeople] = useState(2);
  const [staple, setStaple] = useState<Staple>("rice");
  const [picked, setNeeds] = useState<Need[] | null>(null); // this basket only; starts from the saved needs
  const needs = picked ?? mine;
  const [asked, setAsked] = useState<WeekInput | null>(null);
  const week = useMemo(() => (asked ? makeWeek(asked, all) : null), [asked, all]);
  const make = (turn: number) => setAsked({ goal, budget: Math.max(1, Number(budget) || 0), people, needs, staple, turn });
  const pill = (on: boolean) => `rounded-full border-[1.5px] px-3.5 py-2 text-sm font-semibold ${on ? "border-kart-green bg-kart-mint text-kart-green-dark" : "border-kart-line bg-white hover:border-kart-green"}`;
  const unknown = week && asked ? new Set(week.days.flatMap((d) => PLAN_MEALS.flatMap((m) => kitFit(d[m], asked.needs, all).unknown.map((p) => p.id)))).size : 0;

  return (
    <div className="pb-28">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          make(0);
        }}
        className="grid gap-5 rounded-3xl border border-kart-line bg-white p-4 sm:p-5"
      >
        <fieldset>
          <legend className="mb-2 font-bold">{t("Goal")}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {GOALS.map((g) => (
              <button key={g.id} type="button" aria-pressed={goal === g.id} onClick={() => setGoal(g.id)} className={`flex items-start gap-3 rounded-2xl border-[1.5px] p-3 text-left ${goal === g.id ? "border-kart-green bg-kart-mint" : "border-kart-line hover:border-kart-green"}`}>
                <span className="text-2xl" aria-hidden>{g.icon}</span>
                <span><b className="block">{t(g.label)}</b><span className="text-[13px] text-kart-muted">{t(g.hint)}</span></span>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <label htmlFor="budget" className="mb-2 block font-bold">{t("Budget for the week (₹)")}</label>
            <input id="budget" type="number" inputMode="numeric" min={1} max={50000} required value={budget} onChange={(e) => setBudget(e.target.value)} className="h-11 w-32 rounded-xl border border-kart-line px-3 font-bold outline-none focus:border-kart-green" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {BUDGETS.map((b) => <button key={b} type="button" onClick={() => setBudget(String(b))} className={pill(budget === String(b))}>{rupee(b)}</button>)}
            </div>
          </div>
          <div>
            <p className="mb-2 font-bold">{t("People")}</p>
            <div className="flex w-fit items-center rounded-xl border-[1.5px] border-kart-green font-bold text-kart-green-deep">
              <button type="button" aria-label={t("Fewer people")} onClick={() => setPeople(Math.max(1, people - 1))} className="size-11">−</button>
              <span className="min-w-6 text-center" aria-live="polite">{people}</span>
              <button type="button" aria-label={t("More people")} onClick={() => setPeople(Math.min(12, people + 1))} className="size-11">+</button>
            </div>
          </div>
          <div>
            <p className="mb-2 font-bold">{t("With the meals")}</p>
            <div className="flex gap-2">
              <button type="button" aria-pressed={staple === "rice"} onClick={() => setStaple("rice")} className={pill(staple === "rice")}>🍚 {t("Rice")}</button>
              <button type="button" aria-pressed={staple === "millet"} onClick={() => setStaple("millet")} className={pill(staple === "millet")}>🌾 {t("Millets")}</button>
            </div>
          </div>
        </div>
        <div>
          <p className="mb-2 font-bold">{t("Food needs")}</p>
          <NeedChips small value={needs} onToggle={(n) => setNeeds(toggled(needs, n))} />
        </div>
        <button type="submit" className="rounded-xl bg-kart-green px-5 py-3 font-bold text-white hover:bg-kart-green-dark sm:w-fit">✨ {t("Make my week")}</button>
      </form>

      {asked && !week && (all.length ? <p role="status" className="mt-5 rounded-2xl bg-kart-offwhite p-5 text-center text-kart-muted">{t("We can't make a full week from what the shop sells for these food needs. Try fewer needs, or another goal.")}</p> : <SoonNote always />)}
      {asked && week && (
        <>
          <div role="status" className={`mt-5 rounded-2xl p-4 ${week.within ? "bg-kart-mint" : "bg-amber-50 text-amber-900"}`}>
            <p className="font-extrabold">
              {t(week.within ? "Your week costs {total}, within your budget of {budget}." : "The cheapest week we found costs {total}. That is over your budget of {budget}.", { total: rupee(week.total), budget: rupee(asked.budget) })}
            </p>
            <p className="text-sm">{t("Oil and salt are not counted. Tick them below if you need them.")}</p>
            {unknown > 0 && <p className="mt-1 text-sm font-semibold">{t("We don't know the packet facts of {n} ingredients. Read the packet before you use them.", { n: unknown })}</p>}
            {asked.needs.includes("low-sugar") && <p className="mt-1 text-sm">{t("Low sugar looks only at sugar. Rice, bread and other starchy food raise blood sugar too.")}</p>}
            {asked.needs.includes("low-salt") && <p className="mt-1 text-sm">{t("Add little salt yourself: the salt you cook with is not in this check.")}</p>}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">{t("7 days of meals")}</h2>
            <button type="button" onClick={() => make((asked.turn ?? 0) + 1)} className="text-sm font-bold text-kart-green">🔄 {t("Show another week")}</button>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {week.days.map((day, d) => (
              <section key={d} className="rounded-2xl border border-kart-line bg-white p-3">
                <h3 className="font-extrabold">{t(DAYS[d])}</h3>
                <ul className="mt-1.5 grid gap-1.5">
                  {PLAN_MEALS.map((m) => (
                    <li key={m} className="text-sm">
                      <span className="block text-xs text-kart-muted">{t(m)}</span>
                      <Link href={`/recipes/${day[m].slug}`} className="flex items-center gap-1.5 font-semibold hover:text-kart-green"><VegMark veg={day[m].veg} /> {t(day[m].name)}</Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <BuyList key={JSON.stringify(asked)} items={week.items} title="Shopping list for the week" />
          <p className="mt-4 text-xs text-kart-muted">{t(NOT_MEDICAL)}</p>
        </>
      )}
    </div>
  );
}
