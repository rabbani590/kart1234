"use client";

import { useLang } from "@/lib/i18n/store";

// English / తెలుగు switch for the header.
export function LangToggle({ className = "" }: { className?: string }) {
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const next = lang === "en" ? "te" : "en";
  return (
    <button
      type="button"
      onClick={() => setLang(next)}
      aria-label={lang === "en" ? "తెలుగులో చూడండి (Switch to Telugu)" : "Switch to English"}
      title={lang === "en" ? "తెలుగు" : "English"}
      className={`shrink-0 rounded-xl border border-kart-line px-2.5 py-2 text-sm sm:px-3 font-bold text-kart-green-dark hover:bg-kart-mint ${className}`}
    >
      <span className="sm:hidden">{lang === "en" ? "తె" : "EN"}</span>
      <span className="hidden sm:inline">{lang === "en" ? "తెలుగు" : "English"}</span>
    </button>
  );
}
