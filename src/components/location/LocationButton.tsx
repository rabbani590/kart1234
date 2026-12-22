"use client";

import { useLocation } from "@/lib/store/location";
import { useT } from "@/lib/i18n";

export function LocationButton() {
  const area = useLocation((s) => s.area);
  const t = useT();
  const setOpen = useLocation((s) => s.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      className="min-w-0 flex-1 text-left lg:w-60 lg:flex-none lg:border-l lg:border-kart-line lg:pl-3"
    >
      <strong className="block truncate text-base sm:hidden">⚡ {t("{n} min delivery", { n: area.etaMinutes })}</strong>
      <strong className="hidden truncate text-base sm:block">{t("Delivery in {n} minutes", { n: area.etaMinutes })}</strong>
      <span className="block truncate text-[13px] text-kart-muted">
        {area.name === area.city ? t(area.name) : `${t(area.name)}, ${t(area.city)}`} {area.pincode} <span className="text-kart-green">▾</span>
      </span>
    </button>
  );
}
