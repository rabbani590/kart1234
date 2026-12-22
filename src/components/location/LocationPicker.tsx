"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkCoordinates, checkPincode, searchServiceAreas } from "@/lib/api";
import { notServedText, serviceMandals } from "@/lib/data/serviceability";
import { useAreas } from "@/lib/store/areas";
import { useLocation } from "@/lib/store/location";
import type { ServiceArea, Serviceability } from "@/lib/types";
import { useT } from "@/lib/i18n";

export function LocationPicker() {
  const router = useRouter();
  const pathname = usePathname();
  const open = useLocation((s) => s.open);
  const setOpen = useLocation((s) => s.setOpen);
  const current = useLocation((s) => s.area);
  const setArea = useLocation((s) => s.setArea);
  useAreas((s) => s.added); // the list below grows when the admin adds a town
  const t = useT();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  // Each lookup gets a number; a result is ignored if a newer choice was made since.
  const lookup = useRef(0);

  useEffect(() => {
    useLocation.persist.rehydrate();
    void useAreas.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setOpen]);

  const choose = (area: ServiceArea) => {
    lookup.current++;
    setBusy(false);
    setLocating(false);
    setArea(area);
    setQ("");
    setError("");
    setHint("");
    if (pathname === "/not-serviceable") router.push("/");
  };

  const handle = (id: number, res: Serviceability) => {
    if (id !== lookup.current) return; // a newer choice won
    setBusy(false);
    setLocating(false);
    if (res.serviceable) {
      if (res.areas.every((a) => a.villagesOnly)) {
        setHint(notServedText(res.area.pincode)); // part of the pincode only: let them pick, don't assume
        return;
      }
      if (res.areas.length > 1) {
        setHint(`We deliver to ${res.areas.length} areas in ${res.area.pincode}. Pick yours below.`);
        return;
      }
      choose(res.area);
      return;
    }
    setOpen(false);
    const params = new URLSearchParams();
    if (res.pincode) params.set("pincode", res.pincode);
    if (res.lat !== undefined && res.lng !== undefined) {
      params.set("lat", String(res.lat));
      params.set("lng", String(res.lng));
    }
    const qs = params.toString();
    router.push(qs ? `/not-serviceable?${qs}` : "/not-serviceable");
  };

  const submitPincode = async () => {
    const pin = q.trim();
    if (!/^\d{6}$/.test(pin)) {
      setError("Enter a 6-digit pincode, or pick an area below.");
      return;
    }
    const id = ++lookup.current;
    setLocating(false);
    setBusy(true);
    handle(id, await checkPincode(pin));
  };

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      setError("Location is not available on this device. Enter your pincode instead.");
      return;
    }
    const id = ++lookup.current;
    setLocating(true);
    setError("");
    setHint("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => handle(id, await checkCoordinates(pos.coords.latitude, pos.coords.longitude)),
      () => {
        if (id !== lookup.current) return;
        setLocating(false);
        setError("We couldn't get your location. Enter your pincode instead.");
      },
      { timeout: 10000 },
    );
  };

  const results = searchServiceAreas(q);

  return (
    <>
      <div
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-50 bg-[rgba(6,30,16,0.45)] transition-opacity ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loc-title"
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-x-0 bottom-0 z-[60] max-h-[85vh] overflow-auto rounded-t-2xl bg-white p-5 shadow-kart-lg transition-all duration-200 md:inset-x-auto md:top-24 md:bottom-auto md:left-1/2 md:w-[480px] md:-translate-x-1/2 md:rounded-2xl ${
          open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 id="loc-title" className="text-lg font-bold">
            {t("Choose delivery location")}
          </h2>
          <button
            type="button"
            aria-label={t("Close")}
            onClick={() => setOpen(false)}
            className="h-9 w-9 rounded-lg text-2xl hover:bg-kart-mint"
          >
            ×
          </button>
        </div>

        <button
          type="button"
          onClick={useGps}
          disabled={locating}
          className="mt-4 flex w-full items-center gap-3 rounded-xl border border-kart-green bg-kart-mint px-4 py-3 text-left font-semibold text-kart-green-dark hover:bg-kart-mint-2 disabled:opacity-60"
        >
          <span aria-hidden>📍</span>
          {t(locating ? "Finding you…" : "Use my current location")}
        </button>

        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submitPincode();
          }}
        >
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setError("");
              setHint("");
            }}
            inputMode="search"
            placeholder={t("Search area or enter pincode")}
            aria-label={t("Search area or enter pincode")}
            className="h-12 min-w-0 flex-1 rounded-xl border border-kart-line bg-kart-offwhite px-4 outline-none focus:border-kart-green focus:bg-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-kart-green px-4 font-bold text-white hover:bg-kart-green-dark disabled:opacity-60"
          >
            {t("Check")}
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {t(error)}
          </p>
        )}
        {hint && (
          <p role="status" className="mt-2 text-sm font-semibold text-kart-green-dark">
            {t(hint)}
          </p>
        )}

        <h3 className="mt-5 text-xs font-bold tracking-wide text-kart-muted uppercase">
          {t("We deliver in")}
        </h3>
        <ul className="mt-2">
          {serviceMandals.map((m) => {
            const inMandal = results.filter((a) => a.city === m);
            if (!inMandal.length) return null;
            return (
              <li key={m} className="mb-3">
                <h4 className="rounded-lg bg-kart-mint px-3 py-1.5 text-sm font-bold text-kart-green-dark">{t("{mandal} mandal", { mandal: t(m) })}</h4>
                <ul className="divide-y divide-kart-line">
                  {inMandal.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        onClick={() => choose(a)}
                        className="flex w-full items-center justify-between gap-3 px-1 py-3 text-left hover:bg-kart-offwhite"
                      >
                        <span className="min-w-0">
                          <span className="block font-semibold">
                            {t(a.name)} <span className="font-normal text-kart-muted">{a.pincode}</span>
                          </span>
                          {a.villages.length > 1 && (
                            <span className="block text-sm text-kart-muted">{a.villages.filter(([v]) => v !== a.name).map(([v]) => t(v)).join(", ")}</span>
                          )}
                        </span>
                        <span className="shrink-0 text-sm font-semibold text-kart-green-dark">
                          {current.id === a.id ? `✓ ${t("Selected")}` : `${a.etaMinutes} ${t("min")}`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
          {results.length === 0 && (
            <li className="py-3 text-sm text-kart-muted">
              {t("No matching area. Enter your 6-digit pincode and press Check.")}
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
