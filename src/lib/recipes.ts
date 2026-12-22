// Turns a recipe kit into cart lines for a number of people, with live prices.
import { allProducts, readyList, variantsOf } from "@/lib/api";
import type { Kit } from "@/lib/data/recipes";
import type { Product } from "@/lib/types";

export type KitItem = { id: number; qty: number; optional: boolean; product: Product };

export const productForGroup = (group: string, list: Product[] = allProducts()): Product | undefined => {
  const p = list.find((x) => x.group === group);
  return p ? variantsOf(p, list)[0] : undefined;
};

export function kitItems(kit: Kit, people = kit.serves, list: Product[] = allProducts()): KitItem[] {
  const scale = people / kit.serves;
  const out: KitItem[] = [];
  for (const line of kit.lines) {
    const product = productForGroup(line.group, list);
    if (!product || out.some((x) => x.id === product.id)) continue;
    const qty = line.fixed ? line.qty : Math.max(1, Math.round(line.qty * scale));
    out.push({ id: product.id, qty, optional: Boolean(line.optional), product });
  }
  return out;
}

/** Needed ingredients the store doesn't sell (by name), and whether it sells enough to offer the kit. */
export function kitGaps(kit: Kit, list: Product[] = allProducts()) {
  const needed = kit.lines.filter((l) => !l.optional);
  const missing = needed.filter((l) => !productForGroup(l.group, list)).map((l) => readyList().find((p) => p.group === l.group)?.name ?? l.group);
  return { missing, enough: missing.length * 2 <= needed.length };
}

export const itemsTotal = (items: { product: Product; qty: number }[]) =>
  items.reduce((s, i) => s + i.product.price * i.qty, 0);
export const itemsMrp = (items: { product: Product; qty: number }[]) =>
  items.reduce((s, i) => s + i.product.mrp * i.qty, 0);

// Kit price for the default number of people, without optional items.
export const kitPrice = (kit: Kit) => itemsTotal(kitItems(kit).filter((i) => !i.optional));

export const pairedProducts = (kit: Kit, list: Product[] = allProducts()): Product[] =>
  (kit.pair ?? []).map((g) => productForGroup(g, list)).filter((p): p is Product => Boolean(p));
