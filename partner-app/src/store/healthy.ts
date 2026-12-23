// "Make it healthy" and food facts of a dish. The names are the same as in src/lib/healthy.ts on the website.
import type { Nutrition } from "./types";

export const HEALTHY = [
  { name: "Less oil", icon: "💧", food: false },
  { name: "Less salt", icon: "🧂", food: false },
  { name: "No sugar", icon: "🚫", food: false },
  { name: "Extra protein", icon: "💪", food: true }, // more food: it has a price and a veg mark
];
export const isHealthy = (o: { name: string }) => HEALTHY.some((h) => h.name.toLowerCase() === o.name.trim().toLowerCase());

export type FactsDraft = { kcal: string; protein: string };
export const factsDraft = (n?: Nutrition | null): FactsDraft => ({ kcal: n?.kcal === undefined ? "" : String(n.kcal), protein: n?.protein === undefined ? "" : String(n.protein) });
/** Null when nothing is typed: customers then see nothing, never a guess. */
export function fromFacts(d: FactsDraft, old?: Nutrition | null): Nutrition | null {
  const n: Nutrition = { ...(old ?? { per: "serving" }) };
  delete n.kcal;
  delete n.protein;
  if (d.kcal !== "") n.kcal = Number(d.kcal);
  if (d.protein !== "") n.protein = Number(d.protein);
  return Object.keys(n).length > 1 ? n : null;
}
/** Digits with at most one point: "12.5". */
export const decimal = (s: string) => s.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").replace(/^\./, "0.").slice(0, 6);
