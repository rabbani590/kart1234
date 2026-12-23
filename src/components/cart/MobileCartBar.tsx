"use client";

import { usePathname } from "next/navigation";
import { hideBottomNav } from "@/components/layout/BottomNav";
import { productById } from "@/lib/api";
import { computeTotals, useCart } from "@/lib/store/cart";
import { rupee } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { useShops } from "@/lib/store/shops";

export const cartBarHiddenOn = (pathname: string) =>
  pathname === "/cart" || pathname === "/assistant" || pathname.startsWith("/recipes/") || pathname === "/regular-list" || pathname === "/monthly-ration" || hideBottomNav(pathname);

/** True when the phone "View cart" bar is on screen (other floating buttons sit above it). */
export function useCartBarShown() {
  const pathname = usePathname();
  const count = useCart((s) => Object.keys(s.items).length);
  return count > 0 && !cartBarHiddenOn(pathname);
}

// Floating "View cart" bar on phones, above the tab bar, with item thumbnails.
export function MobileCartBar() {
  const items = useCart((s) => s.items);
  const tr = useT();
  const setOpen = useCart((s) => s.setOpen);
  useShops(); // a shop's prices can change while its items are in the cart
  const pathname = usePathname();
  const t = computeTotals(items);
  if (!t.count || cartBarHiddenOn(pathname)) return null;
  const icons = Object.keys(items)
    .slice(-3)
    .reverse()
    .map((id) => productById(Number(id))?.icon)
    .filter(Boolean);
  return (
    <div className="fixed inset-x-3 bottom-[72px] z-40 md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl bg-kart-green px-3 py-2.5 text-white shadow-kart-lg"
      >
        <span className="flex -space-x-3">
          {icons.map((icon, i) => (
            <span key={i} className="grid size-10 place-items-center rounded-full border-2 border-kart-green bg-white text-xl">
              {icon}
            </span>
          ))}
        </span>
        <span className="flex-1 text-left leading-tight">
          <b className="block">{tr("View cart")}</b>
          <span className="text-xs opacity-90">
            {tr(t.count > 1 ? "{n} items" : "{n} item", { n: t.count })} · {rupee(t.grand)}
            {t.saved > 0 && ` · ${tr("saved {amount}", { amount: rupee(t.saved) })}`}
          </span>
        </span>
        <span className="text-2xl" aria-hidden>›</span>
      </button>
    </div>
  );
}
