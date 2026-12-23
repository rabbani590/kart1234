"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { create } from "zustand";
import { useCartBarShown } from "@/components/cart/MobileCartBar";
import { realPhone, SUPPORT_PHONE } from "@/lib/data/help";
import { hourLabel, useSettingsHydrated, useStoreNow, useStoreSettings } from "@/lib/store/store-settings";
import { useT } from "@/lib/i18n";

// "Call the store": talk to a real person at the Vuyyuru store from any page.
// The numbers are set by the owner in Admin › Store settings.
const useCallSheet = create<{ open: boolean; setOpen: (o: boolean) => void }>((set) => ({ open: false, setOpen: (open) => set({ open }) }));

const digits = (n: string) => n.replace(/[^\d+]/g, "");
const waNumber = (n: string) => {
  const d = n.replace(/\D/g, "");
  return d.length === 10 ? `91${d}` : d;
};

/** Blank until the admin has typed the store's number: hide the call and WhatsApp buttons then. */
export function useStorePhones() {
  const ready = useSettingsHydrated();
  const s = useStoreSettings();
  const phone = (ready && realPhone(s.storePhone)) || SUPPORT_PHONE;
  const whatsapp = (ready && realPhone(s.whatsapp)) || phone;
  return { phone, whatsapp, tel: `tel:${digits(phone)}`, wa: (text = "") => `https://wa.me/${waNumber(whatsapp)}${text ? `?text=${encodeURIComponent(text)}` : ""}` };
}

const PhoneIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
  </svg>
);

/** Header button. On phones it shows only where the round floating button is hidden, so the location keeps its room. */
export function CallStoreButton() {
  const t = useT();
  const path = usePathname();
  const setOpen = useCallSheet((s) => s.setOpen);
  const { phone, whatsapp } = useStorePhones();
  const float = !NO_FLOAT.some((p) => path.startsWith(p));
  if (!phone && !whatsapp) return null;
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={t("Call the store")}
      title={t("Call the store")}
      className={`${float ? "hidden md:flex" : "flex"} shrink-0 items-center gap-1.5 rounded-xl border border-kart-line px-2.5 py-2 text-sm font-bold text-kart-green-dark hover:bg-kart-mint`}
    >
      <PhoneIcon size={18} />
      <span className="hidden xl:inline">{t("Call store")}</span>
    </button>
  );
}

// Pages that already have their own bar at the bottom of the phone screen.
const NO_FLOAT = ["/shops/", "/assistant", "/pictures", "/kids", "/scan-list", "/meal-planner", "/voice", "/recipes/", "/regular-list", "/daily", "/monthly-ration", "/cart", "/checkout", "/order/", "/admin", "/packer"];

/** Big round green phone button, bottom right on phones (bigger screens have it in the header), plus the sheet both buttons open. */
export function CallStore() {
  const t = useT();
  const path = usePathname();
  const { open, setOpen } = useCallSheet();
  const cartBar = useCartBarShown();
  const { phone, whatsapp, tel, wa } = useStorePhones();
  const { state } = useStoreNow();
  const settings = useStoreSettings();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const float = !NO_FLOAT.some((p) => path.startsWith(p));
  const isOpen = state ? state.open : true;
  if (!phone && !whatsapp) return null;

  return (
    <>
      {float && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("Call the store")}
          className={`fixed right-3 z-40 grid size-14 place-items-center rounded-full bg-kart-green text-white shadow-kart-lg ring-4 ring-white hover:bg-kart-green-dark md:hidden ${
            cartBar ? "bottom-[140px]" : "bottom-[84px]"
          }`}
        >
          <PhoneIcon size={26} />
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[rgba(6,30,16,0.45)] md:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("Talk to the Pakkinti Basket store")}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-kart-lg md:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold">{t("Talk to the Pakkinti Basket store")}</h2>
                <p className="mt-1 text-[15px] text-kart-muted">
                  {t("A real person at our Vuyyuru shop will help you order, change an order or answer questions.")}
                </p>
              </div>
              <button
                type="button"
                aria-label={t("Close")}
                onClick={() => setOpen(false)}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-kart-offwhite text-2xl hover:bg-kart-mint"
              >
                ×
              </button>
            </div>

            {phone && <a
              href={tel}
              className="mt-4 flex items-center gap-3 rounded-2xl bg-kart-green px-4 py-4 text-white hover:bg-kart-green-dark"
            >
              <span className="grid size-12 place-items-center rounded-full bg-white/20"><PhoneIcon size={26} /></span>
              <span className="leading-tight">
                <b className="block text-lg">{t("Call the store")}</b>
                <span className="text-[15px] opacity-90">{phone}</span>
              </span>
            </a>}
            <a
              href={wa(t("Hello Pakkinti Basket, I need help with my order."))}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 flex items-center gap-3 rounded-2xl border-2 border-[#25D366] px-4 py-3.5 font-bold text-[#128C7E] hover:bg-[#25D366]/10"
            >
              <span className="grid size-12 place-items-center rounded-full bg-[#25D366] text-2xl text-white" aria-hidden>💬</span>
              <span className="text-lg">{t("Message on WhatsApp")}</span>
            </a>

            <p className="mt-4 rounded-xl bg-kart-offwhite px-3.5 py-2.5 text-sm">
              🕘 {t("Open {from} to {to}", { from: hourLabel(settings.openHour), to: hourLabel(settings.closeHour) })}
              {" · "}
              <b className={isOpen ? "text-kart-green-dark" : "text-red-600"}>{t(isOpen ? "Open now" : "Closed now")}</b>
              <br />
              🗣️ {t("We speak Telugu, Hindi and English.")}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
