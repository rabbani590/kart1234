"use client";

import { useEffect, useState } from "react";
import { Choice } from "@/components/checkout/Section";
import { apiFetch } from "@/lib/backend";
import { useT } from "@/lib/i18n";
import { pickupMapUrl, type PickupPlace } from "@/lib/orders";

/** Where this cart can be collected, from the server; null while asking, or when it can't be. */
export function usePickupPlace(items: Record<number, number>, areaId: string) {
  const [place, setPlace] = useState<PickupPlace | null>(null);
  // The store depends on whose items these are and on the area, not on how many.
  const first = Object.keys(items)[0];
  useEffect(() => {
    if (!first) return;
    let gone = false;
    void apiFetch<{ pickup: PickupPlace | null }>("/api/cart/quote", { body: { items: { [first]: 1 }, areaId } }).then((r) => !gone && setPlace(r.ok ? r.data.pickup : null));
    return () => {
      gone = true;
    };
  }, [first, areaId]);
  return place;
}

export function PickupChoice({ place, pickup, onChange }: { place: PickupPlace; pickup: boolean; onChange: (pickup: boolean) => void }) {
  const t = useT();
  return (
    <section className="rounded-3xl bg-white p-4 shadow-kart sm:p-5">
      <div role="radiogroup" aria-label={t("Delivery or pickup")} className="grid grid-cols-2 gap-2.5">
        <Choice selected={!pickup} onSelect={() => onChange(false)}>
          <b className="block">🛵 {t("Deliver to me")}</b>
        </Choice>
        <Choice selected={pickup} onSelect={() => onChange(true)}>
          <b className="block">🏪 {t("Store pickup")}</b>
          <span className="text-[13px] text-kart-muted">{t("No delivery charge")}</span>
        </Choice>
      </div>
      {pickup && (
        <div className="mt-3 rounded-2xl bg-kart-offwhite p-3.5 text-sm">
          <span className="text-kart-muted">{t("Collect from")}</span>
          <b className="block text-base">{place.name}</b>
          <p>{place.address}</p>
          <a href={pickupMapUrl(place)} target="_blank" rel="noreferrer" className="mt-1 inline-block py-1 font-bold text-kart-green-dark underline">
            {t("Show the way")}
          </a>
        </div>
      )}
    </section>
  );
}
