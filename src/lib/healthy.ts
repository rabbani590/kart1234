// "Make it healthy": less oil, less salt, no sugar or extra protein on a restaurant's dish.
// Each one is an ordinary add-on with a fixed name, so carts, bills, packing and older apps
// already know it. The restaurant switches on the ones its kitchen really does.
import type { Nutrition } from "@/lib/nutrition";

export type HealthyChoice = { id: string; name: string; icon: string; food?: boolean };
export const HEALTHY: HealthyChoice[] = [
  { id: "less-oil", name: "Less oil", icon: "💧" },
  { id: "less-salt", name: "Less salt", icon: "🧂" },
  { id: "no-sugar", name: "No sugar", icon: "🚫" },
  { id: "extra-protein", name: "Extra protein", icon: "💪", food: true }, // more food: it has a price and a veg mark
];

/** The healthy choice an add-on is, by its name; undefined for raita and the like. */
export const healthyOf = (o: { name: string }) => HEALTHY.find((h) => h.name.toLowerCase() === o.name.trim().toLowerCase());

/** An item's add-ons in two lists: the healthy choices, in the usual order, and the rest. */
export function splitAddons<O extends { name: string }>(addons: O[] | undefined): { healthy: O[]; extras: O[] } {
  const all = addons ?? [];
  return {
    healthy: HEALTHY.flatMap((h) => all.find((a) => healthyOf(a) === h) ?? []),
    extras: all.filter((a) => !healthyOf(a)),
  };
}

/** Calories and protein as typed in a form. */
export type FactsDraft = { kcal: string; protein: string };
export const factsDraft = (n?: Nutrition | null): FactsDraft => ({ kcal: n?.kcal === undefined ? "" : String(n.kcal), protein: n?.protein === undefined ? "" : String(n.protein) });
/** The facts to save: the two numbers typed, and anything else that was known. Null when nothing is. */
export function fromFacts(d: FactsDraft, old?: Nutrition | null): Nutrition | null {
  const { kcal: _k, protein: _p, ...rest } = old ?? { per: "serving" as const };
  void _k;
  void _p;
  const n: Nutrition = { ...rest, ...(d.kcal !== "" ? { kcal: Number(d.kcal) } : {}), ...(d.protein !== "" ? { protein: Number(d.protein) } : {}) };
  return Object.keys(n).length > 1 ? n : null;
}

/** "450 kcal · 28 g protein", or "" when neither is known. */
export const nutritionLine = (n: Nutrition | null | undefined, t: (en: string, vars?: Record<string, string | number>) => string = (en, vars) => en.replace("{n}", String(vars?.n))) =>
  n ? [n.kcal !== undefined && t("{n} kcal", { n: n.kcal }), n.protein !== undefined && t("{n} g protein", { n: n.protein })].filter(Boolean).join(" · ") : "";

export const NOT_MEDICAL_DISH = "This is not medical advice. For diabetes, allergies or any illness, ask your doctor.";
