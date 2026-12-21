import type { Metadata } from "next";
import { MealPlanner } from "@/components/planner/MealPlanner";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Weekly meal planner",
  description: "Plan breakfast, lunch and dinner for the week and get one grocery list for all of it.",
};

export default function MealPlannerPage() {
  return (
    <div className="mt-5">
      <div className="mb-4 rounded-3xl bg-gradient-to-br from-sky-100 via-kart-mint to-amber-50 p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🗓️ <T>Weekly meal planner</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>Pick what you&apos;ll cook each day. We add up every ingredient into one grocery list, so you shop once for the whole week.</T>
        </p>
      </div>
      <MealPlanner />
    </div>
  );
}
