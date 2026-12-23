// Facts about a food as printed on its packet, typed in by the store, and what they say about a
// customer's food needs. One set of fields for our own products, local shops' items and
// restaurant dishes; shared with the phone apps.
//
// Rules: every fact is optional and nothing is ever guessed. A missing fact is "unknown", shown
// as "Not known", never as safe. This is not medical advice, and no text may say it is.

/** What the numbers are for. Packets in India print them per 100 g or 100 ml, restaurants per serving. */
export const PER = ["100g", "100ml", "pack", "serving", "piece"] as const;
export type Per = (typeof PER)[number];
export const PER_LABEL: Record<Per, string> = { "100g": "per 100 g", "100ml": "per 100 ml", pack: "per pack", serving: "per serving", piece: "per piece" };

/** In the order of an Indian packet. Sodium is in mg, as printed; the rest in grams, energy in kcal. */
export const NUTRIENTS = [
  { key: "kcal", label: "Energy", unit: "kcal", max: 5000 },
  { key: "protein", label: "Protein", unit: "g", max: 1000 },
  { key: "carbs", label: "Carbohydrate", unit: "g", max: 1000 },
  { key: "sugar", label: "Total sugars", unit: "g", max: 1000 },
  { key: "addedSugar", label: "Added sugars", unit: "g", max: 1000 },
  { key: "fibre", label: "Fibre", unit: "g", max: 1000 },
  { key: "fat", label: "Total fat", unit: "g", max: 1000 },
  { key: "sodium", label: "Sodium", unit: "mg", max: 50000 },
] as const;
export type NutrientKey = (typeof NUTRIENTS)[number]["key"];
export type Nutrition = { per: Per } & Partial<Record<NutrientKey, number>>;

export const DIETS = ["vegan", "veg", "egg", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];
/** "contains" and "may": the packet says so. "none": someone read the packet, and it names no peanuts. */
export const PEANUTS = ["contains", "may", "none"] as const;
export type FoodFacts = {
  diet?: Diet; // the green, brown or red mark on the packet
  jain?: boolean; // no onion, garlic, potato or other roots
  peanuts?: (typeof PEANUTS)[number];
};

/** Anything the checks below can look at. `veg` is the local shops' own veg mark. */
export type FoodItem = { unit: string; nutrition?: Nutrition | null; food?: FoodFacts | null; veg?: boolean };

/** What is wrong with typed-in numbers, or null. The admin page and the server both ask. */
export function nutritionProblem(n: Nutrition): string | null {
  const wrong = NUTRIENTS.find((x) => n[x.key] !== undefined && !(n[x.key]! >= 0 && n[x.key]! <= x.max));
  if (wrong) return `${wrong.label} must be a number from 0 to ${wrong.max}.`;
  if (n.per === "100g" || n.per === "100ml") {
    const over = NUTRIENTS.find((x) => x.unit === "g" && (n[x.key] ?? 0) > 100);
    if (over) return `${over.label} can't be more than 100 g in 100 g.`;
    if ((n.kcal ?? 0) > 950) return "Energy can't be more than 950 kcal in 100 g.";
  }
  if (n.sugar !== undefined && n.carbs !== undefined && n.sugar > n.carbs) return "Total sugars can't be more than the carbohydrate.";
  if (n.sugar !== undefined && n.addedSugar !== undefined && n.addedSugar > n.sugar) return "Added sugars can't be more than the total sugars.";
  return null;
}

export const foodProblem = (f: FoodFacts): string | null => (f.jain && (f.diet === "egg" || f.diet === "nonveg") ? "Food with egg, meat or fish can't be Jain." : null);

// ---------- Food needs ----------

export const NEEDS = [
  { id: "low-sugar", label: "Low sugar", icon: "🍬" },
  { id: "low-salt", label: "Low salt", icon: "🧂" },
  { id: "veg", label: "Vegetarian", icon: "🟢" },
  { id: "jain", label: "Jain", icon: "🙏" },
  { id: "no-peanuts", label: "No peanuts", icon: "🥜" },
] as const;
export type Need = (typeof NEEDS)[number]["id"];
export const isNeed = (v: unknown): v is Need => NEEDS.some((n) => n.id === v);

export type Fit = "yes" | "no" | "unknown";

// FSSAI's limits for the words "low sugar" and "low sodium" (Advertising and Claims
// Regulations 2018, Schedule I): per 100 g of solid food, or 100 ml of a drink.
export const LOW_SUGAR_G = { "100g": 5, "100ml": 2.5 };
export const LOW_SODIUM_MG = 120;

/** What is in a pack, from its unit: "500 g", "4 x 70 g", "12 pcs", "4 pcs (approx. 600 g)". */
export function packSize(unit: string): { g?: number; ml?: number; pieces?: number } {
  const out: { g?: number; ml?: number; pieces?: number } = {};
  const u = unit.toLowerCase().replace(/,/g, "");
  const size = u.match(/(?:(\d+)\s*[x×]\s*)?(\d+(?:\.\d+)?)\s*(kg|kgs|g|gm|gms|grams?|ml|l|ltr|litres?|liters?)\b/);
  if (size) {
    const n = Number(size[1] ?? 1) * Number(size[2]);
    if (size[3].startsWith("k")) out.g = n * 1000;
    else if (size[3].startsWith("g")) out.g = n;
    else if (size[3] === "ml") out.ml = n;
    else out.ml = n * 1000;
  }
  const pieces = u.match(/(\d+)\s*(pcs?|pieces?|eggs?|nos?|slices?)\b/);
  if (pieces) out.pieces = Number(pieces[1]);
  return out;
}

/** The amount of one nutrient in the whole pack, or null when the facts don't say. */
export function inPack(item: FoodItem, key: NutrientKey): number | null {
  const n = item.nutrition;
  const v = n?.[key];
  if (!n || v === undefined) return null;
  if (n.per === "pack") return v;
  const size = packSize(item.unit);
  const times = n.per === "100g" ? size.g && size.g / 100 : n.per === "100ml" ? size.ml && size.ml / 100 : n.per === "piece" ? size.pieces : undefined;
  return times ? v * times : null;
}

/** The amount in 100 g or 100 ml, or null when the facts don't say. */
export function per100(item: FoodItem, key: NutrientKey): { value: number; of: "100g" | "100ml" } | null {
  const n = item.nutrition;
  const v = n?.[key];
  if (!n || v === undefined) return null;
  if (n.per === "100g" || n.per === "100ml") return { value: v, of: n.per };
  const all = inPack(item, key);
  const size = packSize(item.unit);
  if (all === null) return null;
  if (size.g) return { value: (all / size.g) * 100, of: "100g" };
  return size.ml ? { value: (all / size.ml) * 100, of: "100ml" } : null;
}

/** Grams of protein ₹10 buys, or null when the facts don't say. */
export function proteinPer10(item: FoodItem & { price: number }): number | null {
  const g = inPack(item, "protein");
  return g === null || item.price <= 0 ? null : (g / item.price) * 10;
}

/** true or false when the packet's mark is known. An egg is not vegetarian in India. */
export function isVeg(item: FoodItem): boolean | undefined {
  const d = item.food?.diet;
  return d ? d === "veg" || d === "vegan" : item.veg;
}

const from = (ok: boolean): Fit => (ok ? "yes" : "no");

/** Does this item fit one food need? "unknown" whenever the fact is missing. */
export function fits(need: Need, item: FoodItem): Fit {
  if (need === "veg") {
    const veg = isVeg(item);
    return veg === undefined ? "unknown" : from(veg);
  }
  if (need === "jain") {
    if (isVeg(item) === false || item.food?.jain === false) return "no";
    return item.food?.jain ? "yes" : "unknown";
  }
  if (need === "no-peanuts") {
    const p = item.food?.peanuts;
    return p ? from(p === "none") : "unknown";
  }
  const x = per100(item, need === "low-sugar" ? "sugar" : "sodium");
  if (!x) return "unknown";
  return from(x.value <= (need === "low-sugar" ? LOW_SUGAR_G[x.of] : LOW_SODIUM_MG));
}

/** All needs together: one "no" is a no, and any missing fact leaves it unknown. */
export function fitsAll(needs: readonly Need[], item: FoodItem): { fit: Fit; no: Need[]; unknown: Need[] } {
  const no = needs.filter((n) => fits(n, item) === "no");
  const unknown = needs.filter((n) => fits(n, item) === "unknown");
  return { fit: no.length ? "no" : unknown.length ? "unknown" : "yes", no, unknown };
}

export const hasFacts = (item: FoodItem) =>
  !!item.nutrition && NUTRIENTS.some((n) => item.nutrition![n.key] !== undefined) || !!item.food && Object.keys(item.food).length > 0;

export const NOT_MEDICAL = "This is not medical advice. For diabetes, allergies or any illness, read the packet and ask your doctor.";
