// "Cook it or order it": which recipe kit is the same dish as one on a restaurant's menu.
// Only a sure match counts. "Chicken fry piece biryani" is not "Chicken biryani", so every word
// that is not just a style or a size has to be the same.
import { KITS } from "@/lib/data/recipes";
import { looseSpelling } from "@/lib/search/loose-spelling";

// Other names restaurants write for a kit's dish.
const ALSO: Record<string, string[]> = {
  "andhra-chicken-curry": ["Chicken curry", "Kodi kura", "Chicken kura", "Chicken masala curry"],
  "gongura-chicken": ["Gongura kodi", "Gongura chicken curry"],
  "chicken-fry": ["Kodi vepudu", "Chicken vepudu"],
  "mutton-curry": ["Mutton kura", "Mamsam kura"],
  "gongura-mutton": ["Gongura mamsam", "Gongura mutton curry"],
  "prawns-curry": ["Prawn curry", "Royyala kura", "Royyala iguru"],
  "fish-pulusu": ["Chepala pulusu", "Fish curry"],
  "egg-curry": ["Kodi guddu kura", "Egg masala curry"],
  "paneer-butter-masala": ["Paneer butter masala curry"],
  "gutti-vankaya": ["Gutti vankaya curry", "Gutti vankaya kura"],
  "bendakaya-fry": ["Bendakaya vepudu", "Bhindi fry"],
  "aloo-kurma": ["Aloo kurma curry"],
  "veg-kurma": ["Veg kurma", "Vegetable kurma"],
  "chicken-biryani": ["Chicken dum biryani", "Kodi biryani"],
  "mutton-biryani": ["Mutton dum biryani"],
  "prawns-biryani": ["Prawn biryani", "Royyala biryani"],
  "veg-biryani": ["Vegetable biryani", "Veg dum biryani"],
  pulihora: ["Chintapandu pulihora", "Tamarind rice"],
  "lemon-rice": ["Nimmakaya pulihora"],
  "curd-rice": ["Perugu annam", "Daddojanam"],
  "tomato-rasam": ["Rasam", "Tomato rasam", "Tomato charu"],
  "tomato-pappu": ["Tomato dal"],
  "palakura-pappu": ["Palak dal", "Palakura dal"],
  "mamidikaya-pappu": ["Mango dal", "Mamidikaya dal"],
  "idli-dosa": ["Idli", "Dosa", "Plain dosa", "Idly", "Sada dosa"],
  poha: ["Poha", "Atukulu upma"],
  "bread-omelette": ["Bread omelet"],
  "onion-pakodi": ["Pakodi", "Onion pakoda", "Ullipaya pakodi"],
  "mirchi-bajji": ["Mirapakaya bajji", "Mirchi bajji"],
  "semiya-payasam": ["Payasam"],
  "masala-chai": ["Masala tea"],
  "filter-coffee": ["Filter coffee"],
  "nimmakaya-sharbat": ["Lemon sharbat"],
};

const STYLE = new Set(["special", "spl", "hyderabadi", "andhra", "home", "style", "homestyle", "fresh", "hot", "plate", "full", "half", "single", "family", "pack", "mini", "regular", "the", "with", "and", "rayalaseema", "telangana"]);

/** The words that make the dish, spelled one way and in one order: "Spl. Chicken Biriyani (full)" is "biryani chicken". */
const keyOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/biriyani|briyani|biriani/g, "biryani")
    .split(/[^\p{L}\p{M}]+/u)
    .filter((w) => w && !STYLE.has(w))
    .map((w) => looseSpelling(w) || w)
    .sort()
    .join(" ");

let byKey: Map<string, { slug: string; veg: boolean }> | null = null;
function kits() {
  if (byKey) return byKey;
  byKey = new Map();
  for (const k of KITS) {
    if (k.collection === "packs" || !k.steps.length) continue; // a party pack isn't a dish
    for (const name of [k.name, ...(ALSO[k.slug] ?? [])]) {
      const key = keyOf(name);
      if (key && !byKey.has(key)) byKey.set(key, { slug: k.slug, veg: k.veg });
    }
  }
  return byKey;
}

/** The recipe kit for a dish on a menu, or undefined. A veg dish never leads to a non-veg recipe, or the other way round. */
export function recipeForDish(name: string, veg?: boolean): string | undefined {
  const hit = kits().get(keyOf(name));
  return hit && (veg === undefined || veg === hit.veg) ? hit.slug : undefined;
}
