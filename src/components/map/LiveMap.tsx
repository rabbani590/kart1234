"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as GlMap, Marker } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { MapPoint } from "@/lib/live-map";
import type { GeoPoint } from "@/lib/types";
import { useT } from "@/lib/i18n";

// OpenFreeMap is free without limits, but promises no uptime: every use must make sense without the map.
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const GIVE_UP_MS = 20_000;
const MOVE_MS = 1500;
const ICONS = { rider: "🛵", shop: "🏪", home: "🏠" };

type Props = {
  points: MapPoint[];
  center?: GeoPoint; // where to open when there are no points yet
  className?: string;
  onPick?: (p: GeoPoint) => void; // tapping the map marks a place
  onState?: (s: "ready" | "failed") => void;
};

/** A map with markers. Says so, with a retry, when the map can't be loaded. */
export function LiveMap(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <MapBox key={attempt} {...props} retry={() => setAttempt((n) => n + 1)} />;
}

function MapBox({ points, center, className = "h-72", onPick, onState, retry }: Props & { retry: () => void }) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<GlMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLElement; frame: number }>());
  const touched = useRef(false); // the person moved the map: leave their view alone
  const shownIds = useRef("");
  const [gl, setGl] = useState<typeof import("maplibre-gl") | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const latest = useRef({ points, center, onPick, onState, t });
  useEffect(() => {
    latest.current = { points, center, onPick, onState, t };
  });

  useEffect(() => {
    let gone = false;
    let tiles = 0;
    let errors = 0;
    const end = (s: "ready" | "failed") => {
      if (gone) return;
      clearTimeout(timer);
      setState(s);
      latest.current.onState?.(s);
    };
    const timer = setTimeout(() => end("failed"), GIVE_UP_MS);
    void (async () => {
      try {
        const lib = await import("maplibre-gl");
        if (gone || !box.current) return;
        lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
        const { points: p, center: c, t: tr, onPick: picking } = latest.current;
        const at = p[0] ?? c ?? { lat: 16.3667, lng: 80.8442 }; // Vuyyuru
        const m = new lib.Map({
          container: box.current,
          style: STYLE,
          center: [at.lng, at.lat],
          zoom: 13,
          attributionControl: false, // the credit below the map is always in view
          dragRotate: false,
          pitchWithRotate: false,
          // The page still scrolls with one finger; two fingers move the map. Not while marking a place.
          cooperativeGestures: !picking,
          locale: {
            "CooperativeGesturesHandler.WindowsHelpText": tr("Use Ctrl + scroll to zoom the map"),
            "CooperativeGesturesHandler.MacHelpText": tr("Use ⌘ + scroll to zoom the map"),
            "CooperativeGesturesHandler.MobileHelpText": tr("Use two fingers to move the map"),
          },
        });
        map.current = m;
        m.touchZoomRotate.disableRotation();
        m.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
        m.on("dragstart", () => (touched.current = true));
        m.on("zoomstart", (e) => {
          if (e.originalEvent) touched.current = true;
        });
        m.on("click", (e) => latest.current.onPick?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
        m.on("data", (e) => {
          if (e.dataType === "source" && "tile" in e && e.tile) tiles++;
        });
        m.on("error", () => {
          errors++;
          if (!m.isStyleLoaded() && !tiles) end("failed");
        });
        // Every tile failing still counts as "load": an empty sheet is no map.
        m.on("load", () => end(errors && !tiles ? "failed" : "ready"));
        setGl(lib);
      } catch {
        end("failed"); // no WebGL on this phone, or the map code didn't download
      }
    })();
    const all = markers.current;
    return () => {
      gone = true;
      clearTimeout(timer);
      all.forEach((x) => cancelAnimationFrame(x.frame));
      all.clear();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!gl || !m) return;
    const all = markers.current;
    for (const [id, x] of all) {
      if (points.some((p) => p.id === id)) continue;
      cancelAnimationFrame(x.frame);
      x.marker.remove();
      all.delete(id);
    }
    for (const p of points) {
      const old = all.get(p.id);
      if (old) {
        old.el.lastElementChild!.textContent = p.label;
        glide(old, p);
        continue;
      }
      const el = document.createElement("div");
      el.className = "live-map-marker";
      if (p.kind === "rider") el.dataset.rider = "";
      const icon = document.createElement("span");
      icon.textContent = ICONS[p.kind];
      const label = document.createElement("b");
      label.textContent = p.label;
      el.append(icon, label);
      all.set(p.id, { el, frame: 0, marker: new gl.Marker({ element: el, anchor: "top", offset: [0, -20] }).setLngLat([p.lng, p.lat]).addTo(m) });
    }
    // Show everything at first, when a marker comes or goes, and when the rider leaves the picture.
    const ids = points.map((p) => p.id).join();
    const out = points.some((p) => !m.getBounds().contains([p.lng, p.lat]));
    if (points.length && (ids !== shownIds.current || (out && !touched.current)) && !(onPick && shownIds.current)) {
      const first = !shownIds.current;
      const b = new gl.LngLatBounds();
      points.forEach((p) => b.extend([p.lng, p.lat]));
      m.fitBounds(b, { padding: { top: 45, bottom: 60, left: 50, right: 50 }, maxZoom: 15.5, animate: !first });
    }
    shownIds.current = ids;
  }, [gl, points, onPick]);

  return (
    <div className="overflow-hidden rounded-3xl border border-kart-line bg-kart-offwhite">
      <div className={`relative ${className}`}>
        <div ref={box} className="h-full w-full" role="region" aria-label={t("Map")} />
        {state !== "ready" && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-kart-offwhite p-4 text-center text-sm text-kart-muted" role="status">
            {state === "loading" ? (
              t("Loading the map…")
            ) : (
              <div>
                <p>{t("The map didn't load.")}</p>
                <button type="button" onClick={retry} className="mt-2 rounded-xl border-[1.5px] border-kart-green bg-white px-4 py-2 font-bold text-kart-green">
                  {t("Try again")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {/* The map data's licence asks for this credit. */}
      <p className="bg-white overflow-hidden px-3 py-1 text-right text-[10px] whitespace-nowrap text-kart-muted">
        <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>{" "}
        <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a>{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
      </p>
    </div>
  );
}

/** Slides a marker to its new place instead of jumping. */
function glide(x: { marker: Marker; frame: number }, to: GeoPoint) {
  const from = x.marker.getLngLat();
  if (from.lat === to.lat && from.lng === to.lng) return;
  cancelAnimationFrame(x.frame);
  const start = performance.now();
  const step = (now: number) => {
    const f = Math.min(1, Math.max(0, (now - start) / MOVE_MS));
    x.marker.setLngLat([from.lng + (to.lng - from.lng) * f, from.lat + (to.lat - from.lat) * f]);
    if (f < 1) x.frame = requestAnimationFrame(step);
  };
  x.frame = requestAnimationFrame(step);
}
