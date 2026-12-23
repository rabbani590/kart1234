// Meals chosen for a goal, a budget and food needs: the weekly diet basket and family plates.
// The dishes are the recipe kits, the prices and packet facts are the store's own products.
// Shared with the customer app (customer-app/scripts/sync-from-website.mjs).
import { allProducts } from "@/lib/api";
import { KITS, kitBySlug, type Kit } from "@/lib/data/recipes";
import { fits, fitsAll, packSize, type Fit, type Need } from "@/lib/nutrition";
import { kitGaps, productForGroup } from "@/lib/recipes";
import type { Product } from "@/lib/types";

// ---------- One grocery list for many dishes ----------

export type GroceryItem = { product: Product; qty: number; optional: boolean; meals: number };

/** Dishes add up; pantry items are bought once. Each dish is for its own number of people. */
export function groceryList(dishes: { kit: Kit; people: number }[], list: Product[] = allProducts()): GroceryItem[] {
  const map = new Map<string, { scaled: number; fixed: number; optional: boolean; meals: number }>();
  for (const { kit, people } of dishes) {
    const scale = people / kit.serves;
    for (const line of kit.lines) {
      const e = map.get(line.group) ?? { scaled: 0, fixed: 0, optional: true, meals: 0 };
      if (line.fixed) e.fixed = Math.max(e.fixed, line.qty);
      else e.scaled += line.qty * scale;
      e.optional &&= !!line.optional;
      e.meals++;
      map.set(line.group, e);
    }
  }
  const out: GroceryItem[] = [];
  for (const [group, e] of map) {
    const product = productForGroup(group, list);
    if (!product) continue;
    const qty = Math.max(1, Math.ceil(e.scaled - 0.01) + e.fixed);
    out.push({ product, qty: Math.min(qty, 20), optional: e.optional, meals: e.meals });
  }
  return out.sort((a, b) => a.product.category.localeCompare(b.product.category) || b.meals - a.meals);
}

// ---------- Does a dish fit someone's food needs? ----------

// What everybody knows about these plain foods, whether or not the store typed it in.
const NEVER_JAIN = new Set(["onion", "garlic", "ginger", "ginger-garlic-paste", "potato", "carrot-ooty", "beetroot", "radish"]);
const PEANUT = new Set(["groundnuts"]);

/**
 * `no`: ingredients that don't fit. `unknown`: ingredients whose packet facts the store hasn't
 * typed in. Salt and oil the cook adds are left out: the page says so.
 */
export function kitFit(kit: Kit, needs: readonly Need[], list: Product[] = allProducts()): { fit: Fit; no: Product[]; unknown: Product[] } {
  const no: Product[] = [];
  const unknown: Product[] = [];
  let bad = needs.includes("veg") && !kit.veg;
  if (needs.length) {
    for (const line of kit.lines) {
      const never = (needs.includes("jain") && NEVER_JAIN.has(line.group)) || (needs.includes("no-peanuts") && PEANUT.has(line.group));
      const p = productForGroup(line.group, list);
      if (never) bad = true;
      if (!p) continue;
      if (never) no.push(p);
      else if (!line.optional) {
        const { fit } = fitsAll(needs, p);
        if (fit === "no") no.push(p);
        if (fit === "unknown") unknown.push(p);
      }
    }
  }
  return { fit: bad || no.length ? "no" : unknown.length ? "unknown" : "yes", no, unknown };
}

// ---------- A week for a goal and a budget ----------

export const GOALS = [
  { id: "everyday", label: "Everyday home food", icon: "🍛", hint: "Tiffin, pappu and a curry each day" },
  { id: "protein", label: "More protein", icon: "💪", hint: "More dal, eggs, chicken, fish and paneer" },
  { id: "light", label: "Lighter meals", icon: "🥗", hint: "More dal, greens and vegetables, no biryani" },
] as const;
export type Goal = (typeof GOALS)[number]["id"];
export const PLAN_MEALS = ["Breakfast", "Lunch", "Dinner"] as const;
export type PlanMeal = (typeof PLAN_MEALS)[number];

const slugs = (...s: string[]) => s.flatMap((x) => kitBySlug(x) ?? []);
const inCollection = (...c: Kit["collection"][]) => KITS.filter((k) => c.includes(k.collection));

/** The dishes a goal prefers for a meal, then every other dish that would do. */
function choices(goal: Goal, meal: PlanMeal): { first: Kit[]; rest: Kit[] } {
  const rest = meal === "Breakfast" ? inCollection("tiffin") : goal === "light" ? inCollection("dal", "curries") : inCollection("dal", "curries", "biryani");
  if (goal === "protein") {
    if (meal === "Breakfast") return { first: slugs("pesarattu", "bread-omelette", "idli-dosa"), rest };
    if (meal === "Lunch") return { first: slugs("palakura-pappu", "egg-curry", "sambar", "tomato-pappu", "fish-pulusu"), rest };
    return { first: slugs("andhra-chicken-curry", "paneer-butter-masala", "egg-curry", "fish-pulusu", "gongura-chicken", "mamidikaya-pappu"), rest };
  }
  if (goal === "light") {
    if (meal === "Breakfast") return { first: slugs("pesarattu", "idli-dosa", "upma", "poha"), rest };
    if (meal === "Lunch") return { first: slugs("palakura-pappu", "tomato-rasam", "tomato-pappu", "majjiga-pulusu", "sambar"), rest };
    return { first: slugs("bendakaya-fry", "sambar", "gutti-vankaya", "palakura-pappu", "egg-curry"), rest };
  }
  if (meal === "Breakfast") return { first: rest, rest };
  if (meal === "Lunch") return { first: inCollection("dal"), rest };
  return { first: inCollection("curries"), rest };
}

/** Dishes to offer someone: ones the store can fill and whose ingredients don't break a need. */
export function dishesFor(goal: Goal, meal: PlanMeal, needs: readonly Need[], list: Product[] = allProducts()): Kit[] {
  const { first, rest } = choices(goal, meal);
  return [...new Set([...first, ...rest])].filter((k) => kitGaps(k, list).enough && kitFit(k, needs, list).fit !== "no");
}

export type Staple = "rice" | "millet";
const STAPLES: Record<Staple, string[]> = {
  rice: ["sona-masoori-rice", "basmati-rice", "brown-rice"],
  millet: ["foxtail-millet-korralu", "little-millet-samalu"],
};
const GRAMS_A_MEAL = 75; // dry rice or millet for one person

/** The cheapest packs that cover `grams`. Null when the store has none that says its weight. */
function staplePacks(staple: Staple, grams: number, needs: readonly Need[], list: Product[]): GroceryItem | null {
  const packs = list.flatMap((product) => {
    const g = STAPLES[staple].includes(product.group) ? packSize(product.unit).g : undefined;
    if (!g || needs.some((n) => fits(n, product) === "no")) return [];
    const qty = Math.min(20, Math.ceil(grams / g));
    return [{ product, qty, optional: false, meals: 14 }];
  });
  return packs.sort((a, b) => a.product.price * a.qty - b.product.price * b.qty)[0] ?? null;
}

export type WeekInput = { goal: Goal; budget: number; people: number; needs: readonly Need[]; staple: Staple; turn?: number };
export type Week = {
  days: Record<PlanMeal, Kit>[];
  items: GroceryItem[];
  total: number; // without the optional items
  within: boolean; // false: even the cheapest week we found costs more than the budget
};

const DAYS_A_WEEK = 7;
const cost = (items: GroceryItem[]) => items.reduce((n, i) => (i.optional ? n : n + i.product.price * i.qty), 0);

/** Null when the store doesn't sell enough for every meal, or nothing fits the needs. `turn`: another week. */
export function makeWeek({ goal, budget, people, needs, staple, turn = 0 }: WeekInput, list: Product[] = allProducts()): Week | null {
  const pools = PLAN_MEALS.map((m) => dishesFor(goal, m, needs, list));
  if (pools.some((p) => !p.length)) return null;
  const rice = staplePacks(staple, GRAMS_A_MEAL * people * DAYS_A_WEEK * 2, needs, list);
  const price = new Map(pools.flat().map((k) => [k.slug, cost(groceryList([{ kit: k, people }], list))]));
  const liked = PLAN_MEALS.map((m, i) => {
    const first = new Set(choices(goal, m).first);
    const fine = pools[i].filter((k) => first.has(k));
    return fine.length ? fine : pools[i];
  });

  // Start from what the goal likes best, a different dish each day where there are enough.
  const days = Array.from({ length: DAYS_A_WEEK }, (_, d) => PLAN_MEALS.map((_, i) => liked[i][(d + turn * 2 + i) % liked[i].length]));
  const total = () => {
    const items = groceryList(days.flat().map((kit) => ({ kit, people })), list);
    // Rice already on the list for a dish is on top of the rice eaten with every meal.
    const same = rice && items.find((x) => x.product.id === rice.product.id);
    if (same && rice) Object.assign(same, { qty: Math.min(20, (same.optional ? 0 : same.qty) + rice.qty), optional: false });
    else if (rice) items.unshift(rice);
    return { items, sum: cost(items) };
  };

  let now: { items: GroceryItem[]; sum: number } = total();
  let best = { days: days.map((d) => [...d]), ...now };
  // Too dear: try weeks of the cheapest dishes, fewer different ones each time. Meals share packs,
  // so the same few dishes over the week cost the least. Then the same without egg, fish and meat.
  const tries = [false, true].flatMap((veg) => Array.from({ length: DAYS_A_WEEK }, (_, i) => ({ veg, n: DAYS_A_WEEK - i })));
  for (const { veg, n } of tries) {
    if (best.sum <= budget) break;
    const from = pools.map((pool) => (veg && pool.some((k) => k.veg) ? pool.filter((k) => k.veg) : pool));
    const cheap = from.map((pool) => [...pool].sort((a, b) => price.get(a.slug)! - price.get(b.slug)!).slice(0, n));
    days.forEach((day, d) => PLAN_MEALS.forEach((_, i) => (day[i] = cheap[i][(d + i + turn) % cheap[i].length])));
    now = total();
    if (now.sum < best.sum) best = { days: days.map((d) => [...d]), ...now };
  }
  days.splice(0, days.length, ...best.days.map((d) => [...d]));
  now = best;
  // Too dear: change one meal at a time to whatever makes the whole list cheapest, keeping variety
  // as long as possible. The whole list counts, because dishes share packs.
  for (const most of [2, 3, DAYS_A_WEEK]) {
    for (let sweep = 0; sweep < 2 && now.sum > budget; sweep++) {
      const before = now.sum;
      for (let slot = 0; slot < DAYS_A_WEEK * PLAN_MEALS.length && now.sum > budget; slot++) {
        const [d, i] = [slot % DAYS_A_WEEK, Math.floor(slot / DAYS_A_WEEK)];
        let pick = days[d][i];
        for (const k of pools[i]) {
          if (k === pick || days.flat().filter((x) => x === k).length >= most) continue;
          const was = days[d][i];
          days[d][i] = k;
          const next = total();
          if (next.sum < now.sum) [now, pick] = [next, k];
          days[d][i] = was;
        }
        days[d][i] = pick;
      }
      if (now.sum < best.sum) best = { days: days.map((d) => [...d]), ...now };
      if (now.sum === before) break;
    }
    if (now.sum <= budget) break;
  }
  // Money left: use it for different dishes in place of ones that come again and again. Dishes that
  // share their ingredients cost little more than the same dish twice.
  if (best.sum <= budget) {
    const week = best.days.map((d) => [...d]);
    days.splice(0, days.length, ...week);
    const used = (k: Kit) => days.flat().filter((x) => x === k).length;
    for (let d = 0; d < DAYS_A_WEEK; d++) {
      for (let i = 0; i < PLAN_MEALS.length; i++) {
        const was = days[d][i];
        const n = used(was);
        if (n < 2) continue;
        const twice = days[d].filter((k) => k === was).length > 1; // the same dish twice in one day
        const others = pools[i].filter((k) => !days[d].includes(k) && (twice || used(k) < n - 1)).sort((a, b) => used(a) - used(b) || price.get(a.slug)! - price.get(b.slug)!);
        for (const k of others) {
          days[d][i] = k;
          const next = total();
          if (next.sum <= budget) {
            best = { days: days.map((x) => [...x]), ...next };
            break;
          }
          days[d][i] = was;
        }
      }
    }
  }
  return { days: best.days.map((d) => ({ Breakfast: d[0], Lunch: d[1], Dinner: d[2] })), items: best.items, total: best.sum, within: best.sum <= budget };
}

// ---------- Family plates ----------

export const PLATE_KINDS = [
  { id: "parent", label: "Parent", icon: "👵", goal: "light", needs: ["low-sugar"] },
  { id: "child", label: "Child", icon: "🧒", goal: "everyday", needs: [] },
  { id: "gym", label: "Gym-goer", icon: "🏋️", goal: "protein", needs: [] },
  { id: "adult", label: "Adult", icon: "🧑", goal: "everyday", needs: [] },
] as const satisfies readonly { id: string; label: string; icon: string; goal: Goal; needs: readonly Need[] }[];
export type PlateKind = (typeof PLATE_KINDS)[number]["id"];
export type Plate = { id: string; kind: PlateKind; name: string; needs: Need[]; dishes: string[] }; // dishes: recipe kit slugs
export const MAX_PLATES = 8;
export const MAX_DISHES = 6;
export const plateKind = (id: PlateKind) => PLATE_KINDS.find((k) => k.id === id) ?? PLATE_KINDS[3];

export const newPlate = (kind: PlateKind, id: string): Plate => ({ id, kind, name: "", needs: [...plateKind(kind).needs], dishes: [] });

/** Every dish this plate can choose from, best first, by meal. */
export function plateChoices(plate: Plate, list: Product[] = allProducts()): Kit[] {
  const { goal } = plateKind(plate.kind);
  const packs = plate.kind === "gym" ? inCollection("gym").filter((k) => kitGaps(k, list).enough && kitFit(k, plate.needs, list).fit !== "no") : [];
  return [...new Set([...PLAN_MEALS.flatMap((m) => dishesFor(goal, m, plate.needs, list)), ...packs])];
}

/** Breakfast, lunch and dinner for one day. `turn` gives other dishes. */
export function suggestDishes(plate: Plate, turn = 0, list: Product[] = allProducts()): string[] {
  const { goal } = plateKind(plate.kind);
  const out: string[] = [];
  for (const m of PLAN_MEALS) {
    const all = dishesFor(goal, m, plate.needs, list).filter((k) => !out.includes(k.slug));
    if (all.length) out.push(all[turn % all.length].slug);
  }
  return out;
}

/** What to buy for all plates together: one order. */
export const platesList = (plates: Plate[], list: Product[] = allProducts()) =>
  groceryList(plates.flatMap((p) => p.dishes.flatMap((s) => kitBySlug(s) ?? []).map((kit) => ({ kit, people: 1 }))), list);
