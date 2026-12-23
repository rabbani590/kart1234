"use client";

// A local shop's items: add, price, switch on and off, remove, and approve a medical shop's items.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BulkItems } from "@/components/admin/BulkItems";
import { EmojiPicker } from "@/components/admin/EmojiPicker";
import { drafts, FactInputs, fromDrafts, HealthyRows, OptionRows } from "@/components/admin/OptionRows";
import type { AdminShop } from "@/components/admin/StoresAdmin";
import { readyList, searchIn } from "@/lib/api";
import { apiFetch } from "@/lib/backend";
import { rupee } from "@/lib/format";
import { factsDraft, fromFacts, healthyOf, nutritionLine } from "@/lib/healthy";
import { MEAL_WINDOWS, MEALS, type Meal } from "@/lib/repeats";
import { kindInfo, MAX_ADDONS, MAX_SIZES, type ShopItemView } from "@/lib/shops";
import { Pic } from "@/components/ui/Pic";
import { PhotoField } from "./PhotoField";
import { btnGhost, btnPrimary, inputCls, inputFit } from "./ui";

type Item = ShopItemView & { section: string; available: boolean; counted: boolean };
type List = { items: Item[]; total: number; sections: string[] };

export function ShopItemsAdmin({ shop, onChanged }: { shop: AdminShop; onChanged: () => Promise<void> }) {
  const [list, setList] = useState<List | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState<Item | "new" | null>(null);
  const [bulk, setBulk] = useState(false);
  const url = `/api/admin/stores/${shop.id}/items`;

  const load = useCallback(async () => {
    const r = await apiFetch<List>(`${url}?limit=1000`);
    if (r.ok) setList(r.data);
    else setError(r.error);
  }, [url]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the request
    void load();
  }, [load]);

  const act = async (path: string, init: { method: string; body?: unknown }) => {
    const r = await apiFetch(path, init);
    setError(r.ok ? "" : r.error);
    if (r.ok) await Promise.all([load(), onChanged()]);
    return r.ok;
  };
  const edit = (p: Item, body: unknown) => act(`${url}/${p.id}`, { method: "PATCH", body });
  const waiting = list?.items.filter((p) => p.pending && !p.rx).length ?? 0;

  return (
    <div className="mt-4 border-t border-kart-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Items {list && <span className="text-sm font-medium text-kart-muted">{list.total}</span>}</h3>
        <div className="flex flex-wrap gap-2">
          {!bulk && <button type="button" className={btnGhost} onClick={() => setBulk(true)}>⬆ Many at once</button>}
          {form !== "new" && <button type="button" className={btnGhost} onClick={() => setForm("new")}>+ Add item</button>}
        </div>
      </div>
      {bulk && <BulkItems url={url} kind={shop.kind} onClose={() => setBulk(false)} onSaved={async () => void (await Promise.all([load(), onChanged()]))} />}
      {shop.kind === "medical" && (
        <div className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          {waiting > 0 && <b className="block">{waiting} waiting for your approval.</b>}
          Approve only items sold without a prescription: bandages, cotton, thermometers, baby care, balms. Don&apos;t approve anything marked Rx, Schedule H, H1 or X, sleeping or pain tablets that need a prescription, or cough syrup.
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{error}</p>}
      {form === "new" && (
        <ItemForm shop={shop} sections={list?.sections ?? []} onCancel={() => setForm(null)} onSave={(body) => act(url, { method: "POST", body }).then((ok) => ok && setForm(null))} />
      )}
      {!list && !error && <p className="mt-3 text-sm text-kart-muted">Loading…</p>}
      {list && !list.items.length && form !== "new" && <p className="mt-3 text-sm text-kart-muted">No items yet. The owner can add them in the Partner app, or you can add them here.</p>}
      <ul className="mt-2 divide-y divide-kart-line">
        {list?.items.map((p) => (
          <li key={p.id} className="py-3">
            <div className="flex flex-wrap items-center gap-3">
              <Pic photo={p.photo} icon={p.icon} className="size-11 rounded-xl bg-kart-offwhite text-2xl" />
              <div className="min-w-40 flex-1 text-sm">
                <b className="block">{p.name}</b>
                <span className="text-kart-muted">
                  {[p.section, p.unit, p.veg === undefined ? "" : p.veg ? "Veg" : "Non-veg", p.tiffin?.length ? `Tiffin: ${p.tiffin.join(", ")}` : ""].filter(Boolean).join(" · ")}
                </span>
                {!!p.sizes?.length && <span className="block">{p.sizes.map((s) => `${s.name} ${rupee(s.price)}${s.off ? " (sold out)" : ""}`).join(" · ")}</span>}
                {!!p.addons?.length && <span className="block text-kart-muted">Add-ons: {p.addons.map((a) => `${a.name} +${rupee(a.price)}`).join(", ")}</span>}
                {!p.sizes?.length && nutritionLine(p.nutrition) && <span className="block text-kart-muted">{nutritionLine(p.nutrition)}</span>}
                {p.rx ? <span className="block font-bold text-red-700">Needs a prescription: not sold online</span> : p.pending && <span className="block font-bold text-[#8a5a00]">Waiting for approval</span>}
              </div>
              <div className="text-right text-sm">
                <b className="block">{(p.sizes?.length ?? 0) > 1 && "from "}{rupee(p.price)}</b>
                <span className={p.available ? "text-kart-muted" : "font-bold text-red-700"}>{!p.available ? "Sold out" : p.counted ? `${p.stock} left` : "Available"}</span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {shop.kind === "medical" && !p.rx && (
                <button type="button" className={p.pending ? btnPrimary : btnGhost} onClick={() => edit(p, { approved: !!p.pending })}>{p.pending ? "Approve" : "Take back approval"}</button>
              )}
              {!p.counted && <button type="button" className={btnGhost} onClick={() => edit(p, { available: !p.available })}>{p.available ? "Mark sold out" : "Mark available"}</button>}
              <button type="button" className={btnGhost} onClick={() => setForm(form !== "new" && form?.id === p.id ? null : p)}>Edit</button>
              <button type="button" className={btnGhost} onClick={() => window.confirm(`Remove ${p.name} from ${shop.name}?`) && act(`${url}/${p.id}`, { method: "DELETE" })}>Remove</button>
            </div>
            {form !== "new" && form?.id === p.id && (
              <ItemForm shop={shop} item={p} sections={list.sections} onCancel={() => setForm(null)} onSave={(body) => edit(p, body).then((ok) => ok && setForm(null))} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

const yesNo = (v: boolean | undefined) => (v === undefined ? "" : v ? "yes" : "no");

function ItemForm({ shop, item, sections, onSave, onCancel }: { shop: AdminShop; item?: Item; sections: string[]; onSave: (body: Record<string, unknown>) => Promise<unknown>; onCancel: () => void }) {
  const kind = kindInfo(shop.kind)!;
  const [f, setF] = useState({
    name: item?.name ?? "",
    section: item?.section ?? "",
    unit: item?.unit ?? "",
    price: item ? String(item.price) : "",
    mrp: item && item.mrp !== item.price ? String(item.mrp) : "",
    icon: item?.icon ?? kind.icon,
    photo: item?.photo ?? "",
    description: item?.description ?? "",
    veg: yesNo(item?.veg),
    rx: yesNo(item?.rx),
    counted: item ? item.counted : shop.kind !== "restaurant",
    stock: item?.counted ? String(item.stock) : "",
  });
  const [sizes, setSizes] = useState(() => drafts(item?.sizes));
  const [addons, setAddons] = useState(() => drafts(item?.addons));
  const [facts, setFacts] = useState(() => factsDraft(item?.nutrition));
  const [jain, setJain] = useState(yesNo(item?.food?.jain));
  const [peanuts, setPeanuts] = useState<string>(item?.food?.peanuts ?? "");
  const [tiffin, setTiffin] = useState<Meal[]>(item?.tiffin ?? []);
  const sized = sizes.length > 0;
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<typeof f>) => setF((old) => ({ ...old, ...change }));
  const food = kind.licence === "food";

  // Common products to copy the name, pack size and picture from. Prices are always typed.
  const copy = !item && shop.kind !== "restaurant" && shop.kind !== "medical" && f.name.trim().length > 1;
  const ready = copy ? searchIn(readyList(), f.name).slice(0, 6) : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const stock = f.counted ? { stock: Number(f.stock) || 0 } : !item || item.counted ? { available: true } : {};
    await onSave({
      name: f.name,
      section: f.section,
      unit: f.unit,
      ...(sized ? {} : { price: Number(f.price), mrp: Number(f.mrp || f.price) }),
      ...(shop.kind === "medical" ? {} : { sizes: fromDrafts(sizes), addons: fromDrafts(addons) }),
      icon: f.icon,
      photo: f.photo,
      description: f.description,
      ...(f.veg ? { veg: f.veg === "yes" } : {}),
      ...(f.rx ? { rx: f.rx === "yes" } : {}),
      ...(shop.kind === "restaurant" ? { tiffin } : {}),
      ...(food
        ? {
            ...(sized ? {} : { nutrition: fromFacts(facts, item?.sizes?.length ? null : item?.nutrition) }),
            food: { ...item?.food, jain: jain && f.veg !== "no" ? jain === "yes" : null, peanuts: peanuts || null },
          }
        : {}),
      ...stock,
    });
    setBusy(false);
  };
  const label = "block text-sm font-semibold";
  const listId = `sections-${shop.id}-${item?.id ?? "new"}`;
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl bg-kart-offwhite p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>Name<input className={inputCls} required maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className={label}>
          Section
          <input className={inputCls} required maxLength={40} list={listId} value={f.section} onChange={(e) => set({ section: e.target.value })} />
          <datalist id={listId}>{[...new Set([...sections, ...kind.sections])].map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        {ready.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm sm:col-span-2">
            <span className="text-kart-muted">Copy from the ready list:</span>
            {ready.map((r) => (
              <button key={r.id} type="button" className="rounded-full border border-kart-line bg-white px-3 py-1 font-semibold hover:border-kart-green" onClick={() => set({ name: r.name, unit: r.unit, icon: r.icon })}>
                {r.icon} {r.name}, {r.unit}
              </button>
            ))}
          </div>
        )}
        <label className={label}>Size or pack<input className={inputCls} required maxLength={30} placeholder={shop.kind === "restaurant" ? "1 plate" : "1 kg"} value={f.unit} onChange={(e) => set({ unit: e.target.value })} /></label>
        {!sized && <div className="grid grid-cols-2 gap-3">
          <label className={label}>Price ₹<input className={inputCls} required type="number" min={1} value={f.price} onChange={(e) => set({ price: e.target.value })} /></label>
          <label className={label}>MRP ₹<input className={inputCls} type="number" min={1} placeholder="same" value={f.mrp} onChange={(e) => set({ mrp: e.target.value })} /></label>
        </div>}
        {shop.kind !== "medical" && (
          <>
            <OptionRows title="Size" hint={`with its own full price, such as Half and Full${food ? ". Boxes: price ₹, calories (kcal), protein (g)" : ""}`} example="Half" list={sizes} max={MAX_SIZES} facts={food} onChange={setSizes} />
            <OptionRows title="Add-on" hint="the customer may add these; the price is on top" example="Raita" list={addons.filter((a) => !healthyOf(a))} max={MAX_ADDONS - addons.filter(healthyOf).length} veg={food} onChange={(l) => setAddons([...l, ...addons.filter(healthyOf)])} />
            {shop.kind === "restaurant" && <HealthyRows list={addons} max={MAX_ADDONS} onChange={setAddons} />}
          </>
        )}
        {food && (
          <label className={label}>
            Veg or non-veg
            <select className={inputCls} required={shop.kind === "restaurant"} value={f.veg} onChange={(e) => set({ veg: e.target.value })}>
              <option value="">{shop.kind === "restaurant" ? "Choose" : "Not said"}</option>
              <option value="yes">Veg</option>
              <option value="no">Non-veg</option>
            </select>
          </label>
        )}
        {shop.kind === "restaurant" && (
          <fieldset>
            <legend className="text-sm font-semibold">Daily tiffin <span className="font-normal text-kart-muted">customers may order it for every day</span></legend>
            <div className="mt-2 flex gap-5 text-sm">
              {MEALS.map((m) => (
                <label key={m} className="flex items-center gap-2">
                  <input type="checkbox" className="size-5 accent-kart-green" checked={tiffin.includes(m)} onChange={(e) => setTiffin((l) => (e.target.checked ? [...l, m] : l.filter((x) => x !== m)))} />
                  {m === "lunch" ? "Lunch" : "Dinner"}, {MEAL_WINDOWS[m].label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {food && (
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-semibold">Food facts <span className="font-normal text-kart-muted">{sized ? "type calories and protein beside each size" : "for one serving"}. Leave empty what you don&apos;t know: customers then see nothing, never a guess</span></legend>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {!sized && <FactInputs value={facts} of="One serving" onChange={(change) => setFacts((old) => ({ ...old, ...change }))} />}
              {f.veg !== "no" && (
                <select className={`${inputFit} w-48`} aria-label="Jain" value={jain} onChange={(e) => setJain(e.target.value)}>
                  <option value="">Jain: not known</option>
                  <option value="yes">Jain: yes (no onion, garlic or roots)</option>
                  <option value="no">Jain: no</option>
                </select>
              )}
              <select className={`${inputFit} w-48`} aria-label="Peanuts" value={peanuts} onChange={(e) => setPeanuts(e.target.value)}>
                <option value="">Peanuts: not known</option>
                <option value="contains">Contains peanuts</option>
                <option value="may">May contain peanuts</option>
                <option value="none">No peanuts</option>
              </select>
            </div>
          </fieldset>
        )}
        {shop.kind === "medical" && (
          <label className={label}>
            Needs a doctor&apos;s prescription?
            <select className={inputCls} required value={f.rx} onChange={(e) => set({ rx: e.target.value })}>
              <option value="">Choose</option>
              <option value="no">No, anyone can buy it</option>
              <option value="yes">Yes (not sold online)</option>
            </select>
          </label>
        )}
        <label className={label}>
          Stock
          <select className={inputCls} value={f.counted ? "count" : "switch"} onChange={(e) => set({ counted: e.target.value === "count" })}>
            <option value="switch">On or off, no counting</option>
            <option value="count">Count the pieces</option>
          </select>
        </label>
        {f.counted && <label className={label}>Pieces in stock<input className={inputCls} required type="number" min={0} max={49999} value={f.stock} onChange={(e) => set({ stock: e.target.value })} /></label>}
        <label className={`${label} sm:col-span-2`}>Description (optional)<input className={inputCls} maxLength={500} value={f.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <PhotoField shopId={shop.id} label="Photo" photo={f.photo} icon={f.icon} onPick={(photo) => set({ photo })} />
        <div className={label}>Emoji, shown when there is no photo<EmojiPicker value={f.icon} productName={f.name} onPick={(icon) => set({ icon })} /></div>
      </div>
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary} disabled={busy}>{busy ? "Saving…" : item ? "Save item" : "Add item"}</button>
        <button type="button" className={btnGhost} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
