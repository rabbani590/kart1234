"use client";

import { useCart } from "@/lib/store/cart";
import { useT } from "@/lib/i18n";

// ADD button that turns into a − qty + stepper. Used on cards, product page and cart lines.
export function AddToCart({ id, size = "md" }: { id: number; size?: "md" | "lg" }) {
  const qty = useCart((s) => s.items[id] ?? 0);
  const t = useT();
  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);
  const big = size === "lg";

  if (!qty) {
    return (
      <button
        type="button"
        onClick={() => add(id)}
        className={`rounded-lg border-[1.5px] border-kart-green bg-kart-mint font-extrabold text-kart-green transition-colors hover:bg-kart-green hover:text-white ${
          big ? "h-12 px-10 text-base" : "h-9 px-5 text-sm"
        }`}
      >
        {t("ADD")}
      </button>
    );
  }

  return (
    <div
      className={`flex items-center overflow-hidden rounded-lg bg-kart-green font-extrabold text-white ${
        big ? "h-12 text-base" : "h-9 text-sm"
      }`}
    >
      <button
        type="button"
        aria-label={t("Remove one")}
        onClick={() => remove(id)}
        className={`h-full hover:bg-kart-green-dark ${big ? "w-12" : "w-8"}`}
      >
        −
      </button>
      <span className="min-w-6 text-center" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        aria-label={t("Add one")}
        onClick={() => add(id)}
        className={`h-full hover:bg-kart-green-dark ${big ? "w-12" : "w-8"}`}
      >
        +
      </button>
    </div>
  );
}
