// English and Telugu. Texts are keyed by the English; a missing Telugu text shows English.
// telugu.json comes from the website (npm run sync); telugu-app.json has the app's own texts.
import { useCallback } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import own from "@/data/telugu-app.json";
import website from "@/data/telugu.json";
import { appStorage } from "./storage";

export type Lang = "en" | "te";
export type Vars = Record<string, string | number>;

const te: Record<string, string> = { ...website, ...own };

export const useLang = create<{ lang: Lang; setLang: (lang: Lang) => void }>()(
  persist((set) => ({ lang: "en", setLang: (lang) => set({ lang }) }), { name: "kart-lang", storage: appStorage }),
);

const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s);

// Finished English sentences from the server ("Add ₹120 more to use FRESH10") match keys with {placeholders}.
let patterns: { re: RegExp; names: string[]; te: string }[] | null = null;
function byPattern(en: string) {
  patterns ??= Object.entries(te)
    .filter(([k]) => /\{\w+\}/.test(k) && k.replace(/\{\w+\}/g, "").trim().length > 3)
    .map(([k, v]) => {
      const names = [...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      const src = k.split(/\{\w+\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)");
      return { re: new RegExp(`^${src}$`), names, te: v };
    });
  for (const p of patterns) {
    const m = p.re.exec(en);
    if (m) return fill(p.te, Object.fromEntries(p.names.map((n, i) => [n, te[m[i + 1]] ?? m[i + 1]])));
  }
}

export function translate(lang: Lang, en: string, vars?: Vars) {
  if (lang === "en") return fill(en, vars);
  const hit = te[en];
  if (hit !== undefined) return fill(hit, vars);
  return (!vars && byPattern(en)) || fill(en, vars);
}

const UNITS: Record<string, string> = {
  pcs: "ముక్కలు", pc: "ముక్క", slices: "స్లైసులు", approx: "సుమారు", pack: "ప్యాక్", packs: "ప్యాక్‌లు", bunch: "కట్ట",
  dozen: "డజను", sheets: "షీట్లు", rolls: "రోల్స్", tablets: "మాత్రలు", bars: "బార్లు", sachets: "సాచెట్లు",
};

export function useT() {
  const lang = useLang((s) => s.lang);
  return useCallback((en: string, vars?: Vars) => translate(lang, en, vars), [lang]);
}
export function useUnit() {
  const lang = useLang((s) => s.lang);
  return useCallback((u: string) => (lang === "en" ? u : u.split(" + ").map((part) => te[part] ?? part.replace(/[A-Za-z]+/g, (w) => UNITS[w.toLowerCase()] ?? w)).join(" + ")), [lang]);
}
