import data from "@/data/recipes.json";
import { productForGroup, type productIndex } from "./shop";
import type { Kit, Product } from "./types";

export const KITS = data.kits as Kit[];
export const kitBySlug = (slug: string) => KITS.find((k) => k.slug === slug);
export const COLLECTIONS = data.collections as { id: string; name: string; icon: string }[];

export type KitItem = { group: string; product: Product | undefined; qty: number; optional: boolean };

/** What to buy for this many people. Pantry items (`fixed`) don't grow with the number of people. */
export function kitItems(kit: Kit, people: number, groups: ReturnType<typeof productIndex>["groups"]): KitItem[] {
  return kit.lines.map((l) => {
    return {
      group: l.group,
      product: productForGroup(groups, l.group),
      qty: l.fixed ? l.qty : Math.max(1, Math.round((l.qty * people) / kit.serves)),
      optional: !!l.optional,
    };
  });
}
