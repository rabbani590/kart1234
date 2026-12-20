"use client";

import { useEffect, useState } from "react";
import { AddToCart } from "@/components/ui/AddToCart";
import { PriceBlock } from "@/components/catalog/PriceBlock";
import { productById } from "@/lib/api";
import { useCart } from "@/lib/store/cart";
import { useT, useUnit } from "@/lib/i18n";

// ADD button for a card. Items with several pack sizes open a sheet to pick one.
export function ProductAction({ id, variants }: { id: number; variants: number[] }) {
  const [open, setOpen] = useState(false);
  const t = useT();
  const unit = useUnit();
  const inCart = useCart((s) => variants.reduce((n, v) => n + (s.items[v] ?? 0), 0));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  if (variants.length <= 1) return <AddToCart id={id} />;

  const first = productById(id);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative h-9 rounded-lg border-[1.5px] border-kart-green bg-white px-4 text-sm font-extrabold text-kart-green shadow-kart transition-colors hover:bg-kart-green hover:text-white"
      >
        {inCart ? t("{n} added", { n: inCart }) : t("ADD")}
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded bg-white px-1 text-[9px] font-bold whitespace-nowrap text-kart-muted">
          {t("{n} options", { n: variants.length })}
        </span>
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("Choose a pack size")}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-kart-lg md:rounded-3xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-kart-green-dark">{t("Choose a pack size")}</p>
                <h2 className="text-lg font-extrabold">{first && t(first.name)}</h2>
              </div>
              <button
                type="button"
                aria-label={t("Close")}
                onClick={() => setOpen(false)}
                className="grid size-9 place-items-center rounded-full bg-kart-offwhite text-xl hover:bg-kart-mint"
              >
                ×
              </button>
            </div>
            <ul className="flex flex-col gap-2.5">
              {variants.map((vid) => {
                const v = productById(vid);
                if (!v) return null;
                return (
                  <li key={vid} className="flex items-center gap-3 rounded-2xl border border-kart-line p-3">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-kart-offwhite text-3xl">{v.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{unit(v.unit)}</p>
                      <PriceBlock price={v.price} mrp={v.mrp} />
                    </div>
                    <AddToCart id={v.id} />
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-4 h-12 w-full rounded-xl bg-kart-green font-bold text-white hover:bg-kart-green-dark"
            >
              {t("Done")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
