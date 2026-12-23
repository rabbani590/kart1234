// Office group lunch: one person starts it at a restaurant and shares a link, everyone picks their
// own dish, and the starter places it all as one order. Server side: src/server/lunch.ts.

export const LUNCH_MINUTES = [15, 30, 60, 120] as const;
export const LUNCH_PEOPLE = 20;
export const LUNCH_ITEMS = 6; // of one person, counting quantities

/** Kept on the order, so the restaurant can put a name on each box and everyone knows their part. */
export type OrderLunch = { code: string; people: LunchPerson[] };
/** `pay` is their own dishes plus an equal part of delivery and fees. All of them add up to the order's total. */
export type LunchPerson = { name: string; items: { productId: number; name: string; unit: string; qty: number }[]; pay: number };

export type LunchLine = { productId: number; name: string; unit: string; icon: string; price: number; qty: number; gone?: true };
export type LunchPick = { id: string; name: string; me: boolean; lines: LunchLine[]; subtotal: number };

/** What the server answers. Only the starter sees everyone's picks; others see their own. */
export type Lunch = {
  code: string;
  link: string;
  shop: { id: string; name: string; icon: string };
  areaId: string;
  startedBy: string | null; // first name
  mine: boolean;
  closesAt: number;
  status: "open" | "closed" | "ordered" | "cancelled"; // closed: the time is over, the starter can still order
  people: number; // how many have picked
  maxPeople: number;
  picks: LunchPick[];
  myName: string | null; // null: ask for it before the first pick
  bill: { subtotal: number; delivery: number; fees: { key: string; label: string; amount: number }[]; total: number } | null; // for the starter
  problem: string | null; // why it can't be ordered as it is, for the starter
  order: { id: string | null; status: string; pay: number | null; total: number | null } | null; // id and total only for the starter, pay for whoever picked
};

/** Splits what is on top of the dishes equally; rupees that don't divide go one each to the first ones. */
export function shareLunch<P extends { subtotal: number }>(people: P[], total: number): (P & { pay: number })[] {
  const extra = total - people.reduce((n, p) => n + p.subtotal, 0);
  const each = Math.floor(extra / people.length);
  const left = extra - each * people.length;
  return people.map((p, i) => ({ ...p, pay: p.subtotal + each + (i < left ? 1 : 0) }));
}
