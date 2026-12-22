// The week's meals, kept on this phone, and the one grocery list they add up to.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_QTY } from "./cart";
import { KITS } from "./recipes";
import { productForGroup, type productIndex } from "./shop";
import { appStorage } from "./storage";
import type { Kit, Product } from "./types";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MEALS = ["Breakfast", "Lunch", "Dinner"] as const;
export type Meal = (typeof MEALS)[number];
export type Diet = "veg" | "mixed";
export const slotKey = (day: number, meal: Meal) => `${day}-${meal}`;

type MealPlan = {
  people: number;
  diet: Diet;
  plan: Record<string, string>; // slotKey -> recipe
  setPeople: (n: number) => void;
  setDiet: (d: Diet) => void;
  setMeal: (key: string, slug: string | null) => void;
  setPlan: (plan: Record<string, string>) => void;
};

export const useMealPlan = create<MealPlan>()(
  persist(
    (set) => ({
      people: 4,
      diet: "mixed",
      plan: {},
      setPeople: (n) => set({ people: Math.min(20, Math.max(1, n)) }),
      setDiet: (diet) => set({ diet }),
      setMeal: (key, slug) =>
        set((s) => {
          const plan = { ...s.plan };
          if (slug) plan[key] = slug;
          else delete plan[key];
          return { plan };
        }),
      setPlan: (plan) => set({ plan }),
    }),
    { name: "kart-meal-plan", storage: appStorage },
  ),
);

const FOR_MEAL: Record<Meal, string[]> = { Breakfast: ["tiffin"], Lunch: ["dal", "curries", "biryani"], Dinner: ["curries", "biryani", "dal"] };
export const choices = (meal: Meal, diet: Diet) => KITS.filter((k) => FOR_MEAL[meal].includes(k.collection) && (diet === "mixed" || k.veg));

function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Tiffin every morning, pappu or sambar for lunch, a curry for dinner; the mixed diet has chicken, fish or egg twice a week. */
export function autoPlan(diet: Diet) {
  const breakfast = shuffle(choices("Breakfast", "veg"));
  const lunch = shuffle(KITS.filter((k) => k.collection === "dal"));
  const vegCurry = shuffle(KITS.filter((k) => k.collection === "curries" && k.veg));
  const nonVeg = shuffle(KITS.filter((k) => (k.collection === "curries" || k.collection === "biryani") && !k.veg));
  const plan: Record<string, string> = {};
  DAYS.forEach((_, d) => {
    const dinner = diet === "mixed" && (d === 2 || d === 6) ? nonVeg : vegCurry;
    plan[slotKey(d, "Breakfast")] = breakfast[d % breakfast.length].slug;
    plan[slotKey(d, "Lunch")] = lunch[d % lunch.length].slug;
    plan[slotKey(d, "Dinner")] = dinner[d % dinner.length].slug;
  });
  if (diet === "veg") plan[slotKey(6, "Lunch")] = "veg-biryani";
  return plan;
}

export type Grocery = { product: Product; qty: number; optional: boolean; meals: number };

/** Dishes add up; pantry items (`fixed`) are bought once. */
export function groceryList(kits: Kit[], people: number, groups: ReturnType<typeof productIndex>["groups"]): Grocery[] {
  const need = new Map<string, { scaled: number; fixed: number; optional: boolean; meals: number }>();
  for (const kit of kits) {
    for (const line of kit.lines) {
      const e = need.get(line.group) ?? { scaled: 0, fixed: 0, optional: true, meals: 0 };
      if (line.fixed) e.fixed = Math.max(e.fixed, line.qty);
      else e.scaled += (line.qty * people) / kit.serves;
      e.optional &&= !!line.optional;
      e.meals++;
      need.set(line.group, e);
    }
  }
  return [...need]
    .flatMap(([group, e]) => {
      const product = productForGroup(groups, group);
      return product ? [{ product, qty: Math.min(MAX_QTY, Math.max(1, Math.ceil(e.scaled - 0.01) + e.fixed)), optional: e.optional, meals: e.meals }] : [];
    })
    .sort((a, b) => a.product.category.localeCompare(b.product.category) || b.meals - a.meals);
}
