// Which products have packet facts at all. Shared with the customer app.
import type { Product } from "@/lib/types";

const NOT_FOOD = new Set(["pooja", "personal-care", "cleaning", "stationery"]);
const NOT_FOOD_SUBS = new Set(["Diapers & Wipes"]);
export const isFood = (p: Pick<Product, "category" | "subcategory">) => !NOT_FOOD.has(p.category) && !NOT_FOOD_SUBS.has(p.subcategory);
