"use client";

import { useEffect } from "react";
import { shopOfItems } from "@/lib/shops";
import { useCart } from "@/lib/store/cart";
import { useShops } from "@/lib/store/shops";
import { useT } from "@/lib/i18n";

// One order comes from one shop. Asked when an item from another shop is added.
export function NewCartDialog() {
  const swap = useCart((s) => s.swap);
  const items = useCart((s) => s.items);
  const confirm = useCart((s) => s.confirmSwap);
  const cancel = useCart((s) => s.cancelSwap);
  const pages = useShops((s) => s.pages);
  const t = useT();

  useEffect(() => {
    if (!swap) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [swap, cancel]);

  if (!swap) return null;
  const nameOf = (list: Record<number, number>) => {
    const id = shopOfItems(Object.keys(list).map(Number));
    return id ? (pages[id]?.shop.name ?? t("another shop")) : "Pakkinti Basket";
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={cancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="new-cart-title"
        aria-describedby="new-cart-text"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-kart-lg md:rounded-3xl"
      >
        <h2 id="new-cart-title" className="text-xl font-extrabold">{t("Start a new cart?")}</h2>
        <p id="new-cart-text" className="mt-1.5 text-kart-muted">
          {t("Your cart has items from {old}. One order comes from one shop, so adding from {new} empties it.", { old: nameOf(items), new: nameOf(swap) })}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" autoFocus onClick={cancel} className="rounded-xl border-[1.5px] border-kart-green px-3 py-3 font-bold text-kart-green hover:bg-kart-mint">
            {t("Keep my cart")}
          </button>
          <button type="button" onClick={confirm} className="rounded-xl bg-kart-green px-3 py-3 font-bold text-white hover:bg-kart-green-dark">
            {t("Start new cart")}
          </button>
        </div>
      </div>
    </div>
  );
}
