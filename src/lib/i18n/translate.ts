import { te } from "@/lib/i18n/te";
import type { Lang } from "@/lib/i18n/store";

export type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

// Translations are keyed by the English text itself, so a missing entry
// simply shows English. Use {name} placeholders for values.
export function translate(lang: Lang, en: string, vars?: Vars): string {
  if (lang === "en") return fill(en, vars);
  return fill(te[en] ?? en, vars);
}

// Pack sizes like "6 pcs (approx. 600 g)": numbers and metric units stay,
// counting words are translated.
const UNIT_WORDS: Record<string, string> = {
  pcs: "ముక్కలు",
  pc: "ముక్క",
  slices: "స్లైసులు",
  approx: "సుమారు",
  pack: "ప్యాక్",
  packs: "ప్యాక్‌లు",
  bunch: "కట్ట",
  dozen: "డజను",
  sheets: "షీట్లు",
  rolls: "రోల్స్",
  tablets: "మాత్రలు",
  bars: "బార్లు",
  sachets: "సాచెట్లు",
};

export function translateUnit(lang: Lang, unit: string): string {
  if (lang === "en") return unit;
  return unit.replace(/[A-Za-z]+/g, (w) => UNIT_WORDS[w.toLowerCase()] ?? w);
}
