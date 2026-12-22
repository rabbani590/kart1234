"use client";

import { usePathname } from "next/navigation";
import type { Fee } from "@/lib/orders";
import type { ServiceArea } from "@/lib/types";
import { rupee } from "@/lib/format";
import { useStoreNow } from "@/lib/store/store-settings";
import { useT } from "@/lib/i18n";

// One line under the header when the store is closed, delivery is paused in the
// shopper's area, or extra fees apply right now.
export function StoreBanner() {
  const path = usePathname();
  const { state, fees, zonePaused, area } = useStoreNow();
  const t = useT();
  if (!state || /^\/(admin|packer)/.test(path)) return null;
  let text: string | null = null;
  let tone = "bg-amber-50 text-amber-800";
  if (!state.open) {
    tone = "bg-red-50 text-red-700";
    text =
      state.why === "admin"
        ? t("The store is closed right now. Please check back soon.")
        : t("The store is closed. We open at {time}.", { time: state.opensAt });
  } else if (zonePaused) {
    tone = "bg-red-50 text-red-700";
    text = t("Delivery to {area} is paused for now. Try again in a while.", { area: t(area.name) });
  } else if (fees.some((f) => f.key !== "zone")) {
    text = fees
      .filter((f) => f.key !== "zone")
      .map((f) => `${t(f.label)} ${rupee(f.amount)}`)
      .join(" · ");
  }
  if (!text) return null;
  return (
    <div role="status" className={`px-4 py-2 text-center text-[13px] font-semibold ${tone}`}>
      {text}
    </div>
  );
}

// Extra charges as bill rows.
export function FeeRows({ fees }: { fees: Fee[] }) {
  const t = useT();
  return (
    <>
      {fees.map((f) => (
        <div key={f.key} className="flex justify-between py-1 text-kart-muted">
          <span>{t(f.label)}</span>
          <span className="text-kart-ink">{rupee(f.amount)}</span>
        </div>
      ))}
    </>
  );
}

// Why the shopper cannot order right now, or null.
export function useOrderBlocker(addressArea?: ServiceArea | null): string | null {
  const { state, zonePaused, area } = useStoreNow(addressArea);
  const t = useT();
  if (!state) return null;
  if (!state.open)
    return state.why === "admin"
      ? t("The store is closed right now. Please check back soon.")
      : t("The store is closed. We open at {time}.", { time: state.opensAt });
  if (zonePaused) return t("Delivery to {area} is paused for now. Try again in a while.", { area: t(area.name) });
  return null;
}
