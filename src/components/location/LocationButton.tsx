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
      className="@container min-w-0 flex-1 text-left lg:w-60 lg:flex-none lg:border-l lg:border-kart-line lg:pl-3"
    >
      <strong className="block truncate text-[15px] sm:hidden">
        ⚡ <span className="@[132px]:hidden">{t("{n} min", { n: area.etaMinutes })}</span>
        <span className="hidden @[132px]:inline">{t("{n} min delivery", { n: area.etaMinutes })}</span>
      </strong>
      <strong className="hidden truncate text-base sm:block">{t("Delivery in {n} minutes", { n: area.etaMinutes })}</strong>
      <span className="block truncate text-[13px] text-kart-muted">
        {t(area.name)}
        <span className="hidden sm:inline">
          {area.name !== area.city && `, ${t(area.city)}`} {area.pincode}
        </span>{" "}
        <span className="text-kart-green">▾</span>
      </span>
    </button>
  );
}
