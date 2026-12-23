// Works out from someone's past orders which things they buy regularly and when those run out.
// Says nothing about an item until it was bought on three different days at a fairly even pace.
import { packAmount, stapleOf } from "@/lib/ration";

export const DAY = 86_400_000;
const MIN_TIMES = 3; // days it was bought on
const LAST = 6; // only the newest purchases count: a family's needs change
const MIN_DAYS = 5; // things bought every few days need no reminder
const MAX_DAYS = 120;
const UNEVEN = 0.6; // how much the pace may differ between purchases (standard deviation / average)

export type Bought = { at: number; productId: number; group: string; name: string; unit: string; qty: number };
export type Habit = {
  key: string; // "s:rice" for an everyday need of any brand, else the product's group
  productId: number; // bought last
  name: string;
  qty: number;
  everyDays: number; // how long the last purchase lasts
  lastAt: number;
  dueAt: number;
  lateAt: number; // after this it is forgotten: they stopped buying it, or buy it elsewhere
  soonAt: number; // reminders start here
};

export const needKey = (name: string, group: string) => {
  const s = stapleOf(name);
  return s ? `s:${s.key}` : group;
};

const istDay = (at: number) => Math.floor((at + 5.5 * 3_600_000) / DAY);

export function habitsOf(list: Bought[]): Habit[] {
  const needs = new Map<string, Bought[]>();
  for (const b of [...list].sort((a, b) => a.at - b.at)) {
    const key = needKey(b.name, b.group);
    needs.set(key, [...(needs.get(key) ?? []), b]);
  }
  const out: Habit[] = [];
  for (const [key, all] of needs) {
    // Compared by weight or pieces when every pack says so in the same way, else by number of packs.
    const packs = all.map((b) => packAmount(b.unit));
    const same = packs.every((p) => p && p.of === packs[0]!.of);
    const days: { at: number; amount: number; last: Bought }[] = [];
    all.forEach((b, i) => {
      const amount = b.qty * (same ? packs[i]!.n : 1);
      const d = days[days.length - 1];
      if (d && istDay(d.at) === istDay(b.at)) Object.assign(d, { amount: d.amount + amount, last: b });
      else days.push({ at: b.at, amount, last: b });
    });
    const recent = days.slice(-LAST);
    if (recent.length < MIN_TIMES) continue;
    const newest = recent[recent.length - 1];
    const used = recent.slice(0, -1).reduce((n, d) => n + d.amount, 0);
    const perDay = used / ((newest.at - recent[0].at) / DAY);
    // The pace between every two purchases; a bulk buy for a wedding or a long gap makes it uneven.
    const paces = recent.slice(0, -1).map((d, i) => d.amount / Math.max(1, (recent[i + 1].at - d.at) / DAY));
    const mean = paces.reduce((a, b) => a + b, 0) / paces.length;
    if (Math.sqrt(paces.reduce((n, p) => n + (p - mean) ** 2, 0) / paces.length) / mean > UNEVEN) continue;
    const every = newest.amount / perDay;
    if (every < MIN_DAYS || every > MAX_DAYS) continue;
    const dueAt = newest.at + every * DAY;
    out.push({
      key, productId: newest.last.productId, name: newest.last.name, qty: newest.last.qty, everyDays: Math.round(every), lastAt: newest.at, dueAt,
      soonAt: dueAt - Math.min(5, Math.max(2, every * 0.15)) * DAY,
      lateAt: dueAt + Math.max(7, every * 0.5) * DAY,
    });
  }
  return out.sort((a, b) => a.dueAt - b.dueAt);
}
