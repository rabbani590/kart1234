"use client";

import { factsDraft, fromFacts, HEALTHY, healthyOf, type FactsDraft } from "@/lib/healthy";
import type { Nutrition } from "@/lib/nutrition";
import type { ItemOption } from "@/lib/shops";
import { btnGhost, inputFit } from "./ui";

/** A size or add-on while it is being typed. */
export type OptionDraft = { id?: number; name: string; price: string; veg?: boolean; off?: boolean; nutrition?: Nutrition | null } & Partial<FactsDraft>;
export const drafts = (list?: ItemOption[]): OptionDraft[] => (list ?? []).map((o) => ({ ...o, ...factsDraft(o.nutrition), price: String(o.price) }));
export const fromDrafts = (list: OptionDraft[]) => list.filter((o) => o.name.trim()).map(({ kcal = "", protein = "", ...o }) => ({ ...o, name: o.name.trim(), price: Number(o.price) || 0, nutrition: fromFacts({ kcal, protein }, o.nutrition) }));

/** Calories and protein of one serving. Empty stays "not known". */
export function FactInputs({ value, of, onChange }: { value: Partial<FactsDraft>; of: string; onChange: (change: Partial<FactsDraft>) => void }) {
  return (
    <>
      <input className={`${inputFit} w-28`} aria-label={`${of}: calories (kcal)`} placeholder="kcal" type="number" min={0} max={5000} step="any" value={value.kcal ?? ""} onChange={(e) => onChange({ kcal: e.target.value })} />
      <input className={`${inputFit} w-28`} aria-label={`${of}: protein in grams`} placeholder="protein g" type="number" min={0} max={1000} step="any" value={value.protein ?? ""} onChange={(e) => onChange({ protein: e.target.value })} />
    </>
  );
}

/** The healthy ways this kitchen can cook the dish. `list` is the item's whole add-on list. */
export function HealthyRows({ list, max, onChange }: { list: OptionDraft[]; max: number; onChange: (list: OptionDraft[]) => void }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-semibold">Make it healthy <span className="font-normal text-kart-muted">tick only what the kitchen really does for this dish. Extra protein: price ₹, veg or non-veg, calories (kcal), protein (g)</span></legend>
      <div className="mt-1 space-y-2">
        {HEALTHY.map((h) => {
          const at = list.findIndex((o) => healthyOf(o) === h);
          const o = list[at];
          const set = (change: Partial<OptionDraft>) => onChange(list.map((x, i) => (i === at ? { ...x, ...change } : x)));
          return (
            <div key={h.id} className="flex flex-wrap items-center gap-2">
              <label className="flex min-h-9 min-w-36 items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={!!o}
                  disabled={!o && list.length >= max}
                  onChange={() => onChange(o ? list.filter((x) => x !== o) : [...list, { name: h.name, price: h.food ? "" : "0" }])}
                />
                {h.icon} {h.name}
              </label>
              {o && h.food && (
                <>
                  <input className={`${inputFit} w-24`} aria-label={`${h.name}: price ₹`} placeholder="₹" type="number" required min={0} value={o.price} onChange={(e) => set({ price: e.target.value })} />
                  <select className={`${inputFit} w-28`} aria-label={`${h.name}: veg or non-veg`} required value={o.veg === undefined ? "" : o.veg ? "yes" : "no"} onChange={(e) => set({ veg: e.target.value === "yes" })}>
                    <option value="" disabled>Veg?</option>
                    <option value="yes">Veg</option>
                    <option value="no">Non-veg</option>
                  </select>
                  <FactInputs value={o} of={h.name} onChange={set} />
                </>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

// Rows of sizes ("Half", 120) or add-ons ("Raita", 20) in the item form.
export function OptionRows({ title, hint, example, list, max, veg, facts, onChange }: { title: string; hint: string; example: string; list: OptionDraft[]; max: number; veg?: boolean; facts?: boolean; onChange: (list: OptionDraft[]) => void }) {
  const set = (i: number, change: Partial<OptionDraft>) => onChange(list.map((o, x) => (x === i ? { ...o, ...change } : o)));
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-sm font-semibold">{title} <span className="font-normal text-kart-muted">{hint}</span></legend>
      <div className="mt-1 space-y-2">
        {list.map((o, i) => (
          <div key={o.id ?? `new-${i}`} className="flex flex-wrap items-center gap-2">
            <input className={`${inputFit} min-w-32 flex-1`} aria-label={`${title}: name`} placeholder={example} required maxLength={30} value={o.name} onChange={(e) => set(i, { name: e.target.value })} />
            <input className={`${inputFit} w-24`} aria-label={`${title}: price ₹`} placeholder="₹" type="number" required min={veg ? 0 : 1} value={o.price} onChange={(e) => set(i, { price: e.target.value })} />
            {veg && (
              <select className={`${inputFit} w-28`} aria-label={`${o.name || title}: veg or non-veg`} value={o.veg === false ? "no" : "yes"} onChange={(e) => set(i, { veg: e.target.value === "yes" })}>
                <option value="yes">Veg</option>
                <option value="no">Non-veg</option>
              </select>
            )}
            {facts && <FactInputs value={o} of={o.name || title} onChange={(change) => set(i, change)} />}
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={!!o.off} onChange={(e) => set(i, { off: e.target.checked })} />Sold out</label>
            <button type="button" aria-label={`Remove ${o.name || "this row"}`} className="grid size-9 place-items-center rounded-full bg-white text-lg" onClick={() => onChange(list.filter((_, x) => x !== i))}>×</button>
          </div>
        ))}
        {list.length < max && <button type="button" className={btnGhost} onClick={() => onChange([...list, { name: "", price: "", ...(veg ? { veg: true } : {}) }])}>+ {title}</button>}
      </div>
    </fieldset>
  );
}
