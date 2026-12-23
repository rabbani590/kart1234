"use client";

import { useEffect, useState } from "react";
import { VegMark } from "@/components/shops/VegMark";
import { rupee } from "@/lib/format";
import { healthyOf, nutritionLine, splitAddons } from "@/lib/healthy";
import { useT, useUnit } from "@/lib/i18n";
import { lineId, usualSize, type ItemOption, type ShopItemView } from "@/lib/shops";
import { useCart } from "@/lib/store/cart";

// "Half or full? Raita?" Asked when ADD is pressed on a dish that has sizes or add-ons.
// onPick: take the choice somewhere else than the cart.
export function OptionsSheet({ item: p, onClose, onPick }: { item: ShopItemView; onClose: () => void; onPick?: (id: number, qty: number) => void }) {
  const t = useT();
  const unit = useUnit();
  const addMany = useCart((s) => s.addMany);
  const [size, setSize] = useState(() => usualSize(p)?.id ?? null);
  const [addons, setAddons] = useState<number[]>([]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const id = lineId(p.id, size, addons);
  const has = (o: ItemOption) => addons.includes(o.id);
  const one = (p.sizes?.find((s) => s.id === size)?.price ?? p.price) + (p.addons ?? []).filter(has).reduce((n, a) => n + a.price, 0);
  const { healthy, extras } = splitAddons(p.addons);
  const toggle = (a: ItemOption) => setAddons((l) => (has(a) ? l.filter((x) => x !== a.id) : [...l, a.id]));
  const row = "flex min-h-12 cursor-pointer items-center gap-3 border-b border-kart-line py-2.5 last:border-0 has-disabled:cursor-default has-disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="options-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white text-left shadow-kart-lg md:rounded-3xl"
      >
        <header className="flex items-center gap-3 border-b border-kart-line p-4">
          <span className="text-4xl" aria-hidden>{p.icon}</span>
          <h2 id="options-title" className="min-w-0 flex-1 text-lg leading-tight font-extrabold">{t(p.name)}</h2>
          <button type="button" autoFocus onClick={onClose} aria-label={t("Close")} className="grid size-10 shrink-0 place-items-center rounded-full bg-kart-offwhite text-xl">×</button>
        </header>

        <div className="overflow-y-auto px-4">
          {!!p.sizes?.length && (
            <fieldset className="py-3">
              <legend className="mb-1 font-bold">{t("Choose a size")}</legend>
              {p.sizes.map((s) => (
                <label key={s.id} className={row}>
                  <input type="radio" name="size" className="size-5 accent-kart-green" checked={size === s.id} disabled={s.off} onChange={() => setSize(s.id)} />
                  <span className="flex-1">{unit(s.name)}{s.nutrition && <small className="block text-kart-muted">{nutritionLine(s.nutrition, t)}</small>}{s.off && <small className="ml-2 text-red-700">{t("Sold out")}</small>}</span>
                  <b>{rupee(s.price)}</b>
                </label>
              ))}
            </fieldset>
          )}
          {healthy.length > 0 && (
            <fieldset className="py-3">
              <legend className="mb-2 font-bold">🌿 {t("Make it healthy")} <span className="text-sm font-medium text-kart-muted">{t("The restaurant cooks it this way for you")}</span></legend>
              <div className="flex flex-wrap gap-2">
                {healthy.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    aria-pressed={has(a)}
                    disabled={a.off}
                    onClick={() => toggle(a)}
                    className={`flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-sm font-bold disabled:opacity-50 ${has(a) ? "border-kart-green bg-kart-green text-white" : "border-kart-line hover:border-kart-green"}`}
                  >
                    <span aria-hidden>{has(a) ? "✓" : healthyOf(a)!.icon}</span>
                    {healthyOf(a)!.food && a.veg !== undefined && <VegMark veg={a.veg} />}
                    {unit(a.name)}
                    {nutritionLine(a.nutrition, t) && <small>({nutritionLine(a.nutrition, t)})</small>}
                    {a.price > 0 && <span>+ {rupee(a.price)}</span>}
                    {a.off && <small>{t("Sold out")}</small>}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {extras.length > 0 && (
            <fieldset className="py-3">
              <legend className="mb-1 font-bold">{t("Add extras")} <span className="text-sm font-medium text-kart-muted">{t("If you like")}</span></legend>
              {extras.map((a) => (
                <label key={a.id} className={row}>
                  <input
                    type="checkbox"
                    className="size-5 accent-kart-green"
                    checked={has(a)}
                    disabled={a.off}
                    onChange={() => toggle(a)}
                  />
                  {a.veg !== undefined && <VegMark veg={a.veg} />}
                  <span className="flex-1">{unit(a.name)}{a.off && <small className="ml-2 text-red-700">{t("Sold out")}</small>}</span>
                  <b>{a.price ? `+ ${rupee(a.price)}` : t("FREE")}</b>
                </label>
              ))}
            </fieldset>
          )}
        </div>

        <footer className="flex items-center gap-3 border-t border-kart-line p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex h-12 items-center rounded-xl border-[1.5px] border-kart-green font-extrabold text-kart-green">
            <button type="button" aria-label={t("Remove one")} disabled={qty === 1} onClick={() => setQty(qty - 1)} className="h-full w-11 text-xl disabled:opacity-40">−</button>
            <span className="min-w-6 text-center" aria-live="polite">{qty}</span>
            <button type="button" aria-label={t("Add one")} disabled={qty >= Math.min(20, p.stock)} onClick={() => setQty(qty + 1)} className="h-full w-11 text-xl disabled:opacity-40">+</button>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onPick) onPick(id, qty);
              else addMany({ [id]: qty });
              onClose();
            }}
            className="flex h-12 flex-1 items-center justify-between rounded-xl bg-kart-green px-4 font-bold text-white hover:bg-kart-green-dark"
          >
            <span>{t(onPick ? "Add" : "Add to cart")}</span>
            <span>{rupee(one * qty)}</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
