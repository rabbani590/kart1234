// Turns a recipe kit into cart lines for a number of people, with live prices.
import { allProducts, variantsOf } from "@/lib/api";
import type { Kit } from "@/lib/data/recipes";
import type { Product } from "@/lib/types";

export type KitItem = { id: number; qty: number; optional: boolean; product: Product };

export const productForGroup = (group: string): Product | undefined => {
  const p = allProducts().find((x) => x.group === group);
  return p ? variantsOf(p)[0] : undefined;
};

export function kitItems(kit: Kit, people = kit.serves): KitItem[] {
  const scale = people / kit.serves;
  const out: KitItem[] = [];
  for (const line of kit.lines) {
    const product = productForGroup(line.group);
    if (!product || out.some((x) => x.id === product.id)) continue;
    const qty = line.fixed ? line.qty : Math.max(1, Math.round(line.qty * scale));
    out.push({ id: product.id, qty, optional: Boolean(line.optional), product });
  }
  return out;
}

export const itemsTotal = (items: { product: Product; qty: number }[]) =>
  items.reduce((s, i) => s + i.product.price * i.qty, 0);
export const itemsMrp = (items: { product: Product; qty: number }[]) =>
  items.reduce((s, i) => s + i.product.mrp * i.qty, 0);

// Kit price for the default number of people, without optional items.
export const kitPrice = (kit: Kit) => itemsTotal(kitItems(kit).filter((i) => !i.optional));

export const pairedProducts = (kit: Kit): Product[] =>
  (kit.pair ?? []).map(productForGroup).filter((p): p is Product => Boolean(p));
