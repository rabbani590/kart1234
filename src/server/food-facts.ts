// Checks the food facts the store or a shop typed in (fields in src/lib/nutrition.ts).
import { DIETS, foodProblem, nutritionProblem, NUTRIENTS, PEANUTS, PER, type FoodFacts, type Nutrition, type Per } from "@/lib/nutrition";
import { ApiError } from "./http";

const bad = (m: string) => new ApiError(400, "bad_field", m);
const object = (v: unknown, field: string) => {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw bad(`${field} must be an object.`);
  return v as Record<string, unknown>;
};
const empty = (v: unknown) => v === undefined || v === null || v === "";

/** { per, kcal?, protein?, ... }; null, or an object without any number, means not known. */
export function parseNutrition(v: unknown, field = "nutrition"): Nutrition | null {
  if (empty(v)) return null;
  const b = object(v, field);
  const extra = Object.keys(b).find((k) => k !== "per" && !NUTRIENTS.some((n) => n.key === k));
  if (extra) throw bad(`${field}.${extra} is not a field.`);
  if (!PER.includes(b.per as Per)) throw bad(`${field}.per must be one of: ${PER.join(", ")}.`);
  const out: Nutrition = { per: b.per as Per };
  for (const n of NUTRIENTS) {
    const x = b[n.key];
    if (empty(x)) continue;
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > n.max) throw bad(`${n.label} must be a number from 0 to ${n.max}.`);
    out[n.key] = Math.round(x * 100) / 100;
  }
  const problem = nutritionProblem(out);
  if (problem) throw bad(problem);
  return NUTRIENTS.some((n) => out[n.key] !== undefined) ? out : null;
}

/** { diet?, jain?, peanuts? }; anything left out means not known. */
export function parseFood(v: unknown, field = "food"): FoodFacts | null {
  if (empty(v)) return null;
  const b = object(v, field);
  const extra = Object.keys(b).find((k) => !["diet", "jain", "peanuts"].includes(k));
  if (extra) throw bad(`${field}.${extra} is not a field.`);
  const out: FoodFacts = {};
  if (!empty(b.diet)) {
    if (!DIETS.includes(b.diet as never)) throw bad(`${field}.diet must be one of: ${DIETS.join(", ")}.`);
    out.diet = b.diet as FoodFacts["diet"];
  }
  if (!empty(b.jain)) {
    if (typeof b.jain !== "boolean") throw bad(`${field}.jain must be true or false.`);
    out.jain = b.jain;
  }
  if (!empty(b.peanuts)) {
    if (!PEANUTS.includes(b.peanuts as never)) throw bad(`${field}.peanuts must be one of: ${PEANUTS.join(", ")}.`);
    out.peanuts = b.peanuts as FoodFacts["peanuts"];
  }
  const problem = foodProblem(out);
  if (problem) throw bad(problem);
  return Object.keys(out).length ? out : null;
}
