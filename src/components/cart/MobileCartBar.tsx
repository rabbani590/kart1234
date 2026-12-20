"use client";

import { usePathname } from "next/navigation";
import { computeTotals, useCart } from "@/lib/store/cart";
import { rupee } from "@/lib/format";

// Sticky "View cart" bar on phones, shown once the cart has items.
export function MobileCartBar() {
  const items = useCart((s) => s.items);
  const setOpen = useCart((s) => s.setOpen);
  const pathname = usePathname();
  const t = computeTotals(items);
  if (!t.count || pathname === "/cart" || pathname === "/checkout" || pathname.startsWith("/order/")) return null;
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-between rounded-xl bg-kart-green px-4 py-3.5 font-bold text-white shadow-kart-lg"
      >
        <span>
          {t.count} item{t.count > 1 ? "s" : ""} · {rupee(t.grand)}
        </span>
        <span>View cart ›</span>
      </button>
    </div>
  );
}
