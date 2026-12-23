// "You could try instead": one everyday item for another, with the packet facts side by side when
// the store has typed in both. A suggestion, never a health claim. Shared with the customer app.
import { allProducts } from "@/lib/api";
import { fits, per100, type Need, type NutrientKey } from "@/lib/nutrition";
import { productForGroup } from "@/lib/recipes";
import type { Product } from "@/lib/types";

type Rule = {
  from: string[]; // product groups
  to: string[]; // best first
  note: string;
  show: NutrientKey[]; // facts worth comparing
  never?: Need[]; // people with these needs are not offered it
};

const RULES: Rule[] = [
  { from: ["sona-masoori-rice", "basmati-rice"], to: ["foxtail-millet-korralu", "little-millet-samalu", "brown-rice"], note: "Millets are cooked like rice. Try them for one meal a day.", show: ["fibre", "protein"] },
  { from: ["sugar"], to: ["jaggery"], note: "Jaggery is still sugar. With diabetes, count it like sugar and ask your doctor.", show: ["sugar"], never: ["low-sugar"] },
  { from: ["cola", "lemon-soda", "orange-fizz", "energy-drink", "mango-drink"], to: ["masala-buttermilk", "tender-coconut-water", "soda-water"], note: "A cool drink with less sugar.", show: ["sugar"] },
  { from: ["classic-salted-chips", "masala-chips", "aloo-bhujia", "spicy-mixture"], to: ["roasted-chana-putnalu"], note: "A crunchy snack that isn't fried.", show: ["fat", "sodium", "protein"] },
  { from: ["full-cream-milk"], to: ["toned-fresh-milk"], note: "Toned milk has less fat.", show: ["fat"] },
  { from: ["bombay-rava-sooji", "vermicelli-semiya"], to: ["rolled-oats", "ragi-flour"], note: "Oats upma or ragi java for breakfast.", show: ["fibre", "protein"] },
];

export type Swap = { from: Product; to: Product; note: string; facts: { key: NutrientKey; from: number; to: number; of: "100g" | "100ml" }[] };

// A note that says "less sugar" must not be shown when the packets say otherwise.
const LESS: Record<string, NutrientKey> = { "A cool drink with less sugar.": "sugar", "Toned milk has less fat.": "fat" };

/** Items to try instead of this one, for someone with these food needs. */
export function swapsFor(p: Product, needs: readonly Need[] = [], list: Product[] = allProducts()): Swap[] {
  const rule = RULES.find((r) => r.from.includes(p.group));
  if (!rule || rule.never?.some((n) => needs.includes(n))) return [];
  return rule.to.flatMap((group) => {
    const to = productForGroup(group, list);
    if (!to) return [];
    // Not known is not good enough for an allergy or for sugar; other needs only rule out a clear no.
    if (needs.some((n) => fits(n, to) === "no" || (fits(n, to) === "unknown" && (n === "no-peanuts" || n === "low-sugar")))) return [];
    const facts = rule.show.flatMap((key) => {
      const [a, b] = [per100(p, key), per100(to, key)];
      return a && b && a.of === b.of ? [{ key, from: a.value, to: b.value, of: a.of }] : [];
    });
    const less = LESS[rule.note];
    const known = facts.find((f) => f.key === less);
    if (less && (!known || known.to >= known.from)) return [];
    return [{ from: p, to, note: rule.note, facts }];
  });
}
