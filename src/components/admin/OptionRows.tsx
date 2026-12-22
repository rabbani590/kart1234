"use client";

import type { ItemOption } from "@/lib/shops";
import { btnGhost, inputFit } from "./ui";

/** A size or add-on while it is being typed. */
export type OptionDraft = { id?: number; name: string; price: string; veg?: boolean; off?: boolean };
export const drafts = (list?: ItemOption[]): OptionDraft[] => (list ?? []).map((o) => ({ ...o, price: String(o.price) }));
export const fromDrafts = (list: OptionDraft[]) => list.filter((o) => o.name.trim()).map((o) => ({ ...o, name: o.name.trim(), price: Number(o.price) || 0 }));

// Rows of sizes ("Half", 120) or add-ons ("Raita", 20) in the item form.
export function OptionRows({ title, hint, example, list, max, veg, onChange }: { title: string; hint: string; example: string; list: OptionDraft[]; max: number; veg?: boolean; onChange: (list: OptionDraft[]) => void }) {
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
            <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={!!o.off} onChange={(e) => set(i, { off: e.target.checked })} />Sold out</label>
            <button type="button" aria-label={`Remove ${o.name || "this row"}`} className="grid size-9 place-items-center rounded-full bg-white text-lg" onClick={() => onChange(list.filter((_, x) => x !== i))}>×</button>
          </div>
        ))}
        {list.length < max && <button type="button" className={btnGhost} onClick={() => onChange([...list, { name: "", price: "", ...(veg ? { veg: true } : {}) }])}>+ {title}</button>}
      </div>
    </fieldset>
  );
}
