import type { Metadata } from "next";
import { Suspense } from "react";
import { RecipesBrowser, RecipesList } from "@/components/recipes/RecipesBrowser";
import { T } from "@/components/i18n/T";

export const metadata: Metadata = {
  title: "Andhra recipes & ready ingredient kits",
  description: "Andhra curries, biryani, pappu, tiffin, sweets, cool drinks and party packs. Add every ingredient in one tap.",
};

export default function RecipesPage() {
  return (
    <div className="mt-5">
      <div className="mb-5 rounded-3xl bg-gradient-to-br from-orange-100 via-amber-50 to-kart-mint p-5 sm:p-6">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">🍛 <T>Recipes & ready kits</T></h1>
        <p className="mt-1 max-w-xl text-kart-muted">
          <T>Pick a dish, choose how many people, and add every ingredient to your cart in one tap.</T>
        </p>
      </div>
      <Suspense fallback={<RecipesList />}>
        <RecipesBrowser />
      </Suspense>
    </div>
  );
}
