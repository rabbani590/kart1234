"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { checkCoordinates, checkPincode, searchServiceAreas } from "@/lib/api";
import { useLocation } from "@/lib/store/location";
import type { Serviceability } from "@/lib/types";

export function LocationPicker() {
  const router = useRouter();
  const open = useLocation((s) => s.open);
  const setOpen = useLocation((s) => s.setOpen);
  const current = useLocation((s) => s.area);
  const setArea = useLocation((s) => s.setArea);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    useLocation.persist.rehydrate();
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

  const handle = (res: Serviceability) => {
    setBusy(false);
    if (res.serviceable) {
      setArea(res.area);
      setQ("");
      setError("");
      return;
    }
    setOpen(false);
    router.push(res.pincode ? `/not-serviceable?pincode=${res.pincode}` : "/not-serviceable");
  };

  const submitPincode = async () => {
    const pin = q.trim();
    if (!/^\d{6}$/.test(pin)) {
      setError("Enter a 6-digit pincode, or pick an area below.");
      return;
    }
    setBusy(true);
    handle(await checkPincode(pin));
  };

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      setError("Location is not available on this device. Enter your pincode instead.");
      return;
    }
    setBusy(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      async (pos) => handle(await checkCoordinates(pos.coords.latitude, pos.coords.longitude)),
      () => {
        setBusy(false);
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
            Choose delivery location
          </h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="h-9 w-9 rounded-lg text-2xl hover:bg-kart-mint"
          >
            ×
          </button>
        </div>

        <button
          type="button"
          onClick={useGps}
          disabled={busy}
          className="mt-4 flex w-full items-center gap-3 rounded-xl border border-kart-green bg-kart-mint px-4 py-3 text-left font-semibold text-kart-green-dark hover:bg-kart-mint-2 disabled:opacity-60"
        >
          <span aria-hidden>📍</span>
          {busy ? "Checking…" : "Use my current location"}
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
            }}
            inputMode="search"
            placeholder="Search area or enter pincode"
            aria-label="Search area or enter pincode"
            className="h-12 min-w-0 flex-1 rounded-xl border border-kart-line bg-kart-offwhite px-4 outline-none focus:border-kart-green focus:bg-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-kart-green px-4 font-bold text-white hover:bg-kart-green-dark disabled:opacity-60"
          >
            Check
          </button>
        </form>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-600">
            {error}
          </p>
        )}

        <h3 className="mt-5 text-xs font-bold tracking-wide text-kart-muted uppercase">
          We deliver in
        </h3>
        <ul className="mt-2 divide-y divide-kart-line">
          {results.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  setArea(a);
                  setQ("");
                }}
                className="flex w-full items-center justify-between gap-3 px-1 py-3 text-left hover:bg-kart-offwhite"
              >
                <span>
                  <span className="block font-semibold">{a.name}</span>
                  <span className="block text-sm text-kart-muted">
                    {a.city}, Andhra Pradesh {a.pincode}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-kart-green-dark">
                  {current.id === a.id ? "✓ Selected" : `${a.etaMinutes} min`}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="py-3 text-sm text-kart-muted">
              No matching area. Enter your 6-digit pincode and press Check.
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
