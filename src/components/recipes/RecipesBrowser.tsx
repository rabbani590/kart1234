"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { COLLECTIONS, KITS, type KitCollection } from "@/lib/data/recipes";
import { useT } from "@/lib/i18n";
import { te } from "@/lib/i18n/te";
import { RecipeCard } from "@/components/recipes/RecipeCard";

type Diet = "all" | "veg" | "nonveg";

// /recipes: search, veg / non-veg filter and collection chips over all recipe kits.
export function RecipesBrowser() {
  return <RecipesList param={useSearchParams().get("c")} />;
}

/** All recipes. Also what the page shows before the address is read, so search engines find every recipe link. */
export function RecipesList({ param = null }: { param?: string | null }) {
  const t = useT();
  const initial = COLLECTIONS.find((c) => c.id === param)?.id;
  const [col, setCol] = useState<KitCollection | "all">(initial ?? "all");
  const [diet, setDiet] = useState<Diet>("all");
  const [q, setQ] = useState("");

  const query = q.trim().toLowerCase();
  const list = KITS.filter(
    (k) =>
      (col === "all" || k.collection === col) &&
      (diet === "all" || (diet === "veg") === k.veg) &&
      (!query ||
        [k.name, k.desc, ...k.keys, te[k.name] ?? ""].some((s) => s.toLowerCase().includes(query))),
  );
  const groups = col === "all" && !query ? COLLECTIONS : COLLECTIONS.filter((c) => list.some((k) => k.collection === c.id));

  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap ${
      active ? "border-kart-green bg-kart-green text-white" : "border-kart-line bg-white text-kart-ink hover:border-kart-green"
    }`;

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("Search recipes, e.g. gongura, biryani, cool drinks")}
          className="h-11 w-full rounded-xl border border-kart-line bg-kart-offwhite px-4 text-[15px] outline-none focus:border-kart-green sm:max-w-md"
        />
        <div className="flex gap-2" role="group" aria-label={t("Veg or non-veg")}>
          {(
            [
              ["all", "All"],
              ["veg", "Veg"],
              ["nonveg", "Non-veg"],
            ] as [Diet, string][]
          ).map(([d, label]) => (
            <button key={d} type="button" aria-pressed={diet === d} onClick={() => setDiet(d)} className={chip(diet === d)}>
              {d === "veg" ? "🟢 " : d === "nonveg" ? "🔴 " : ""}
              {t(label)}
            </button>
          ))}
        </div>
      </div>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        <button type="button" aria-pressed={col === "all"} onClick={() => setCol("all")} className={chip(col === "all")}>
          {t("All recipes")}
        </button>
        {COLLECTIONS.map((c) => (
          <button key={c.id} type="button" aria-pressed={col === c.id} onClick={() => setCol(c.id)} className={chip(col === c.id)}>
            {c.icon} {t(c.name)}
          </button>
        ))}
      </div>

      {!list.length && <p className="mt-10 text-center text-kart-muted">{t("No recipes found. Try another word.")}</p>}

      {groups.map((c) => {
        const kits = list.filter((k) => k.collection === c.id);
        if (!kits.length) return null;
        return (
          <section key={c.id} className="mt-7">
            <h2 className="mb-3 text-lg font-bold">
              {c.icon} {t(c.name)} <span className="text-sm font-semibold text-kart-muted">({kits.length})</span>
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {kits.map((k) => (
                <RecipeCard key={k.slug} kit={k} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
