"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hydrationHook } from "@/lib/store/hydrate";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MEALS = ["Breakfast", "Lunch", "Dinner"] as const;
export type Meal = (typeof MEALS)[number];
export const slotKey = (day: number, meal: Meal) => `${day}-${meal}`;

type MealPlanState = {
  people: number;
  plan: Record<string, string>; // slotKey -> recipe kit slug
  setPeople: (n: number) => void;
  setMeal: (key: string, slug: string | null) => void;
  setPlan: (plan: Record<string, string>) => void;
};

export const useMealPlan = create<MealPlanState>()(
  persist(
    (set) => ({
      people: 4,
      plan: {},
      setPeople: (people) => set({ people: Math.min(20, Math.max(1, people)) }),
      setMeal: (key, slug) =>
        set((s) => {
          const plan = { ...s.plan };
          if (slug) plan[key] = slug;
          else delete plan[key];
          return { plan };
        }),
      setPlan: (plan) => set({ plan }),
    }),
    { name: "kart-meal-plan", skipHydration: true },
  ),
);

export const useMealPlanHydrated = hydrationHook(useMealPlan, "kart-meal-plan");
