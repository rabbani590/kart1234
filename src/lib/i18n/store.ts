"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "te";

type LangState = {
  lang: Lang;
  setLang: (lang: Lang) => void;
};

// The shopper's language. Saved on the device; server HTML is always English
// and switches to Telugu right after the first client render.
export const useLang = create<LangState>()(
  persist(
    (set) => ({
      lang: "en",
      setLang: (lang) => set({ lang }),
    }),
    { name: "kart-lang", skipHydration: true }, // hydrated in <LangHydrator />
  ),
);

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === "kart-lang") useLang.persist.rehydrate();
  });
}
