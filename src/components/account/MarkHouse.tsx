"use client";

import { useMemo, useState } from "react";
import { LiveMap } from "@/components/map/LiveMap";
import { useT } from "@/lib/i18n";
import { nearArea, type MapPoint } from "@/lib/live-map";
import type { GeoPoint, ServiceArea } from "@/lib/types";

/** Optional: the exact house, so the rider and the live map don't have to guess from the address. */
export function MarkHouse({ spot, area, onChange }: { spot?: GeoPoint; area: ServiceArea; onChange: (s: GeoPoint | undefined) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState("");
  const points = useMemo<MapPoint[]>(() => (spot ? [{ id: "home", kind: "home", ...spot, label: t("Home") }] : []), [spot, t]);

  const mark = (p: GeoPoint) => {
    if (!nearArea(p, area)) return setError("That place is too far from this address.");
    setError("");
    onChange(p);
  };
  const here = () => {
    setFinding(true);
    setError("");
    const missed = () => {
      setFinding(false);
      setError("We couldn't get your location. Tap the map instead.");
    };
    if (!("geolocation" in navigator)) return missed();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFinding(false);
        mark({ lat: coords.latitude, lng: coords.longitude });
      },
      missed,
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };
  const small = "rounded-xl border-[1.5px] border-kart-green bg-white px-3 py-2 text-sm font-bold text-kart-green";

  return (
    <div className="rounded-2xl bg-kart-mint p-3 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1 basis-48 text-sm">
          <b className="block">{spot ? `✓ ${t("Your house is marked on the map")}` : `📍 ${t("Mark your house on the map (optional)")}`}</b>
          <span className="text-kart-muted">{t("It helps the rider find you.")}</span>
        </div>
        {!open && <button type="button" className={small} onClick={() => setOpen(true)}>{t("Open map")}</button>}
      </div>
      {open && (
        <div className="mt-3">
          <p className="mb-2 text-sm">{t("Tap the map where the house is.")}</p>
          <LiveMap points={points} center={area} onPick={mark} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={small} disabled={finding} onClick={here}>{t(finding ? "Finding you…" : "I'm at this house now")}</button>
            {spot && <button type="button" className={small} onClick={() => onChange(undefined)}>{t("Remove the mark")}</button>}
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-red-700">{t(error)}</p>}
    </div>
  );
}
