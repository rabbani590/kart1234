import { te } from "@/lib/i18n/te";
import type { Lang } from "@/lib/i18n/store";

export type Vars = Record<string, string | number>;

function fill(s: string, vars?: Vars) {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

// Keys with {placeholders} also match finished English sentences, so a message
// built elsewhere ("Add ₹120 more to use FRESH10") still finds its Telugu.
let patterns: { re: RegExp; names: string[]; te: string }[] | null = null;
function byPattern(en: string): string | undefined {
  patterns ??= Object.entries(te)
    .filter(([k]) => k.includes("{"))
    .map(([k, v]) => {
      const names: string[] = [];
      const src = k
        .split(/(\{\w+\})/)
        .map((part) => {
          const m = /^\{(\w+)\}$/.exec(part);
          if (m) {
            names.push(m[1]);
            return m[1] === "n" || m[1] === "m" ? "(\\d[\\d,.]*)" : "(.+?)"; // {n} is always a number
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("");
      return { re: new RegExp(`^${src}$`), names, te: v };
    });
  for (const p of patterns) {
    const m = p.re.exec(en);
    // A long value means a whole paragraph happened to fit a short pattern.
    if (m && m.slice(1).every((v) => v.length <= 60)) return fill(p.te, Object.fromEntries(p.names.map((n, i) => [n, te[m[i + 1]] ?? m[i + 1]])));
  }
  return undefined;
}

// Translations are keyed by the English text itself, so a missing entry
// simply shows English. Use {name} placeholders for values.
export function translate(lang: Lang, en: string, vars?: Vars): string {
  if (lang === "en") return fill(en, vars);
  const hit = te[en];
  if (hit !== undefined) return fill(hit, vars);
  return (!vars && byPattern(en)) || fill(en, vars);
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
  // "Full + Raita": a size and add-ons, each with its own translation.
  return unit
    .split(" + ")
    .map((part) => te[part] ?? part.replace(/[A-Za-z]+/g, (w) => UNIT_WORDS[w.toLowerCase()] ?? w))
    .join(" + ");
}
