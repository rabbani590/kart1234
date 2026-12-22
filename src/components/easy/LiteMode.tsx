"use client";

import { useEffect, useSyncExternalStore } from "react";
import { liteOn, netInfo, slowNetwork, useLite, useLiteHydrated, type LiteChoice } from "@/lib/store/lite";
import { useT } from "@/lib/i18n";

function subscribeNet(cb: () => void) {
  const c = netInfo();
  c?.addEventListener?.("change", cb);
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    c?.removeEventListener?.("change", cb);
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useSlowNetwork() {
  return useSyncExternalStore(subscribeNet, slowNetwork, () => false);
}

export function useOnline() {
  return useSyncExternalStore(subscribeNet, () => navigator.onLine, () => true);
}

/** True when Lite mode is on (chosen, or automatic on a slow network). */
export function useLiteMode() {
  const ready = useLiteHydrated();
  const choice = useLite((s) => s.choice);
  const slow = useSlowNetwork();
  return ready && liteOn(choice, slow);
}

// Mounted once in the root layout: sets <html class="lite">, registers the offline
// cache (service worker) and shows a strip when the phone goes offline.
export function LiteHydrator() {
  const lite = useLiteMode();
  const online = useOnline();
  const t = useT();

  useEffect(() => {
    document.documentElement.classList.toggle("lite", lite);
  }, [lite]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  if (online) return null;
  return (
    <div role="status" className="fixed inset-x-0 top-0 z-[60] bg-kart-ink px-4 py-2 text-center text-sm font-semibold text-white">
      📶 {t("No internet right now. Pages you opened before still work, and your cart is saved.")}
    </div>
  );
}

const CHOICES: { id: LiteChoice; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "on", label: "On" },
  { id: "off", label: "Off" },
];

/** Auto / On / Off switch, used in Account and on the Easy shopping page. */
export function LiteSwitch() {
  const t = useT();
  const ready = useLiteHydrated();
  const choice = useLite((s) => s.choice);
  const setChoice = useLite((s) => s.setChoice);
  const slow = useSlowNetwork();
  const on = ready && liteOn(choice, slow);
  return (
    <div className="flex min-h-14 flex-wrap items-center gap-3.5 px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-kart-offwhite text-lg" aria-hidden>📶</span>
      <span className="min-w-0 flex-1 basis-44">
        <span className="block font-semibold">{t("Lite mode for slow internet")}</span>
        <span className="block text-[13px] text-kart-muted">
          {on ? t("On: no videos, slideshows or animations, to save data") : t("Off")}
          {choice === "auto" && ready && ` · ${slow ? t("slow network found") : t("turns on by itself on 2G/3G")}`}
        </span>
      </span>
      <div role="radiogroup" aria-label={t("Lite mode for slow internet")} className="ml-auto flex rounded-full bg-kart-offwhite p-1">
        {CHOICES.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={choice === o.id}
            onClick={() => setChoice(o.id)}
            className={`rounded-full px-3 py-1.5 text-sm font-bold ${choice === o.id ? "bg-kart-green text-white shadow-kart" : "text-kart-muted"}`}
          >
            {t(o.label)}
          </button>
        ))}
      </div>
    </div>
  );
}
