// Ready boxes: a few products sold together under one name (school snack boxes and the like).
// A box is only a list. Adding it puts its products in the cart, so prices, stock, orders and
// refunds work as for any product, and its price is always today's price of what is in it.
export const BOX_KINDS = ["kids", "gym", "diet", "ration"] as const;
export type BoxKind = (typeof BOX_KINDS)[number];

export type BoxItem = { id: number; qty: number }; // product id
export type ReadyBox = {
  id: string;
  name: string;
  nameTe: string; // blank: the English name is shown
  icon: string;
  on: boolean; // customers see it
  items: BoxItem[];
};

/** A box as the shop and the apps get it: only those that are on and can be bought. */
export type PublicBox = Omit<ReadyBox, "on" | "nameTe"> & { nameTe: string | null };

/** The picture lists of Kids corner: product ids in the admin's order. */
export const KIDS_LISTS = ["snacks", "stationery"] as const;
export type KidsList = (typeof KIDS_LISTS)[number];
export type KidsLists = Record<KidsList, number[]>;
export const MAX_KIDS_LIST = 60;

export type PublicBoxes = Record<BoxKind, PublicBox[]> & { kidsLists: KidsLists };

export const MAX_BOXES = 20;
export const MAX_BOX_ITEMS = 40;
export const MAX_BOX_QTY = 10;

type Sold = { id: number; price: number; mrp: number };

/** What is in a box, today's price and the MRP. Null when one of its products is not sold any more. */
export function openBox<P extends Sold>(box: { items: BoxItem[] }, byId: (id: number) => P | undefined) {
  const lines: { p: P; qty: number }[] = [];
  for (const { id, qty } of box.items) {
    const p = byId(id);
    if (!p) return null;
    lines.push({ p, qty });
  }
  if (!lines.length) return null;
  const total = (k: "price" | "mrp") => lines.reduce((n, l) => n + l.p[k] * l.qty, 0);
  return { lines, price: total("price"), mrp: total("mrp") };
}

/** How many whole boxes a count of each product makes: the boxes in the cart, or the ones the stock allows. */
export const wholeBoxes = (items: BoxItem[], count: (id: number) => number) =>
  items.length ? Math.min(...items.map(({ id, qty }) => Math.floor(count(id) / qty))) : 0;
