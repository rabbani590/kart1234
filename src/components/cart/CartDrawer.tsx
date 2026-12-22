"use client";

import { useEffect } from "react";
import { CartContents, CheckoutButton } from "@/components/cart/CartContents";
import { useCart } from "@/lib/store/cart";
import { useT } from "@/lib/i18n";

export function CartDrawer() {
  const open = useCart((s) => s.open);
  const t = useT();
  const setOpen = useCart((s) => s.setOpen);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setOpen]);

  return (
    <>
      <div
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-50 bg-[rgba(6,30,16,0.45)] transition-opacity ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("My Cart")}
        aria-hidden={!open}
        inert={!open}
        className={`fixed top-0 right-0 z-[60] flex h-full w-[400px] max-w-full flex-col bg-kart-offwhite transition-transform duration-200 ${
          open ? "translate-x-0 shadow-kart-lg" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-kart-line bg-white px-5 py-4">
          <h2 className="text-lg font-bold">{t("My Cart")}</h2>
          <button
            type="button"
            aria-label={t("Close cart")}
            onClick={() => setOpen(false)}
            className="h-9 w-9 rounded-lg text-2xl hover:bg-kart-mint"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-auto p-3.5">
          <CartContents onNavigate={() => setOpen(false)} />
        </div>
        <div className="border-t border-kart-line bg-white p-3.5">
          <CheckoutButton />
        </div>
      </aside>
    </>
  );
}
