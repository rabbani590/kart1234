"use client";

import { computeTotals, useCart } from "@/lib/store/cart";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";

export function CartButton() {
  const items = useCart((s) => s.items);
  const tr = useT();
  const setOpen = useCart((s) => s.setOpen);
  const t = computeTotals(items);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex h-[50px] items-center gap-2.5 rounded-xl bg-kart-green px-4 font-bold whitespace-nowrap text-white transition-colors hover:bg-kart-green-dark"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 8H6" />
        <circle cx="10" cy="20" r="1.4" />
        <circle cx="17" cy="20" r="1.4" />
      </svg>
      {t.count ? (
        <span className="text-left text-xs leading-tight font-semibold">
          {tr(t.count > 1 ? "{n} items" : "{n} item", { n: t.count })}
          <br />
          {rupee(t.subtotal)}
        </span>
      ) : (
        tr("My Cart")
      )}
    </button>
  );
}
