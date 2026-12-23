"use client";

// The packet's facts in the product editor. An empty box means "not known", and customers see that.
import { foodProblem, NUTRIENTS, nutritionProblem, PER, PER_LABEL, type FoodFacts, type FoodItem, type NutrientKey, type Nutrition, type Per } from "@/lib/nutrition";
import { inputCls } from "./ui";

export type FactsDraft = { per: Per; n: Partial<Record<NutrientKey, string>>; diet: string; jain: string; peanuts: string };

export const toDraft = (p: FoodItem | null): FactsDraft => ({
  per: p?.nutrition?.per ?? "100g",
  n: Object.fromEntries(NUTRIENTS.flatMap((x) => (p?.nutrition?.[x.key] === undefined ? [] : [[x.key, String(p.nutrition[x.key])]]))),
  diet: p?.food?.diet ?? "",
  jain: p?.food?.jain === undefined ? "" : p.food.jain ? "yes" : "no",
  peanuts: p?.food?.peanuts ?? "",
});

/** What to save, or the mistake to show. */
export function fromDraft(d: FactsDraft): { nutrition: Nutrition | null; food: FoodFacts | null } | string {
  const nutrition: Nutrition = { per: d.per };
  for (const x of NUTRIENTS) {
    const text = d.n[x.key]?.trim();
    if (!text) continue;
    const v = Number(text);
    if (!Number.isFinite(v)) return `${x.label} must be a number.`;
    nutrition[x.key] = v;
  }
  const food: FoodFacts = {
    ...(d.diet ? { diet: d.diet as FoodFacts["diet"] } : {}),
    ...(d.jain ? { jain: d.jain === "yes" } : {}),
    ...(d.peanuts ? { peanuts: d.peanuts as FoodFacts["peanuts"] } : {}),
  };
  const problem = nutritionProblem(nutrition) ?? foodProblem(food);
  if (problem) return problem;
  return { nutrition: Object.keys(nutrition).length > 1 ? nutrition : null, food: Object.keys(food).length ? food : null };
}

const label = "block text-sm font-semibold";

export function FactsFields({ value: d, onChange }: { value: FactsDraft; onChange: (d: FactsDraft) => void }) {
  return (
    <fieldset className="col-span-2 rounded-2xl border border-kart-line p-3">
      <legend className="px-1 text-sm font-bold">Facts from the packet</legend>
      <p className="mb-2 text-xs text-kart-muted">Copy these from the packet. Leave a box empty if the packet doesn&apos;t say: customers then see “Not known”. Never guess, because people with diabetes or allergies use this.</p>
      <div className="grid grid-cols-2 gap-3">
        <label className={label}>
          Veg or non-veg mark
          <select value={d.diet} onChange={(e) => onChange({ ...d, diet: e.target.value })} className={`${inputCls} mt-1`}>
            <option value="">Not known</option>
            <option value="veg">Vegetarian (green mark)</option>
            <option value="vegan">Vegan (vegan logo)</option>
            <option value="egg">Egg</option>
            <option value="nonveg">Non-vegetarian (brown mark)</option>
          </select>
        </label>
        <label className={label}>
          Peanuts
          <select value={d.peanuts} onChange={(e) => onChange({ ...d, peanuts: e.target.value })} className={`${inputCls} mt-1`}>
            <option value="">Not known</option>
            <option value="contains">Contains peanuts</option>
            <option value="may">“May contain” peanuts or nuts</option>
            <option value="none">I read the packet: no peanuts named</option>
          </select>
        </label>
        <label className={label}>
          Jain (no onion, garlic, potato or roots)
          <select value={d.jain} onChange={(e) => onChange({ ...d, jain: e.target.value })} className={`${inputCls} mt-1`}>
            <option value="">Not known</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
        <label className={label}>
          The numbers below are
          <select value={d.per} onChange={(e) => onChange({ ...d, per: e.target.value as Per })} className={`${inputCls} mt-1`}>
            {PER.map((x) => <option key={x} value={x}>{PER_LABEL[x]}</option>)}
          </select>
        </label>
        {NUTRIENTS.map((x) => (
          <label key={x.key} className={label}>
            {x.label} ({x.unit})
            <input inputMode="decimal" placeholder="Not known" value={d.n[x.key] ?? ""} onChange={(e) => onChange({ ...d, n: { ...d.n, [x.key]: e.target.value.replace(/[^\d.]/g, "") } })} className={`${inputCls} mt-1`} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
