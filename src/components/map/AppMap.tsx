"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLang, useT } from "@/lib/i18n";
import { deliveryPoints, type DeliveryPlaces } from "@/lib/live-map";
import { LiveMap } from "./LiveMap";

type InApp = Window & { ReactNativeWebView?: { postMessage: (s: string) => void } };

const isPoint = (p: unknown): p is { lat: number; lng: number } => {
  const { lat, lng } = (p ?? {}) as Record<string, unknown>;
  return typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
};

function tellApp(message: object) {
  const app = (window as InApp).ReactNativeWebView;
  if (app) app.postMessage(JSON.stringify(message));
  else if (window.parent !== window) window.parent.postMessage(JSON.stringify(message), window.location.origin);
}

/**
 * The map inside the two phone apps (a web view, or a frame in their browser versions).
 * The app sends {location, pickup, drop, view?: "rider"} as JSON whenever something moves.
 */
export function AppMap() {
  const lang = useSearchParams().get("lang");
  const t = useT();
  const [data, setData] = useState<(DeliveryPlaces & { forRider: boolean }) | null>(null);

  useEffect(() => {
    if (lang === "en" || lang === "te") useLang.setState({ lang });
  }, [lang]);

  useEffect(() => {
    const listen = (e: Event) => {
      const { data: raw, origin } = e as MessageEvent;
      // Only the app around this page may move the markers.
      if (!(window as InApp).ReactNativeWebView && origin !== window.location.origin) return;
      try {
        const d = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!d || typeof d !== "object" || !("pickup" in d || "drop" in d || "location" in d)) return;
        setData({
          location: isPoint(d.location) ? d.location : null,
          pickup: isPoint(d.pickup) ? { lat: d.pickup.lat, lng: d.pickup.lng, name: typeof d.pickup.name === "string" ? d.pickup.name : undefined } : null,
          drop: isPoint(d.drop) ? { lat: d.drop.lat, lng: d.drop.lng, exact: d.drop.exact === true } : null,
          forRider: d.view === "rider",
        });
      } catch {
        // not a message for the map
      }
    };
    window.addEventListener("message", listen);
    document.addEventListener("message", listen); // Android's web view
    tellApp({ listening: true });
    return () => {
      window.removeEventListener("message", listen);
      document.removeEventListener("message", listen);
    };
  }, []);

  const points = useMemo(() => (data ? deliveryPoints(data, t, data.forRider) : []), [data, t]);
  return (
    <div className="fixed inset-0 z-[200] bg-white">
      {points.length ? (
        <LiveMap points={points} className="h-[calc(100dvh-26px)]" onState={(s) => tellApp({ [s]: true })} />
      ) : (
        <p className="grid h-full place-items-center text-sm text-kart-muted">{t("Loading the map…")}</p>
      )}
    </div>
  );
}
