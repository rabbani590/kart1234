// The evening job of repeating deliveries: makes the next day's orders from the plans (repeats.ts).
//
// Nothing here trusts a timer. Vercel starts it a few times a night (vercel.json), the site watch
// every now and then, and stores when they look at the coming days. Each round does whatever is
// still open, a day is claimed on the plan before its order is made, and the database refuses a
// second order for the same plan and day. So rounds may come late, twice, at once, or stop halfway.
//
//   from 8 PM   orders for tomorrow are made. A plan whose items are not all on the shelf waits.
//   from 10 PM  those get what there is, or nothing when all of it is sold out.
//   next day    whatever is still open is made up to a while before its delivery time.
import { slotDate } from "@/lib/delivery-slot";
import { addDays, CUTOFF_HOUR, FINAL_HOUR, istTime, wants, windowOf, type RepeatDay } from "@/lib/repeats";
import { baseId, forCustomers } from "@/lib/shops";
import { getStore, type OrderRecord } from "./db";
import { ApiError } from "./http";
import { notifyRepeat } from "./notify";
import { placePlanned } from "./orders";
import { alertPlanned } from "./owner-alerts";
import { noteProblem } from "./problems";
import { daysOff, sellerIdOf } from "./repeats";
import { productLookup } from "./shop-items";
import type { RepeatRecord } from "./store/repeats";

const MINUTE = 60_000;
const STUCK_MS = 3 * MINUTE; // a round that stopped halfway
const ROUND_MS = 40_000; // leave the rest to the next round
const AT_ONCE = 3;
const LEAD_MS = { daily: 30 * MINUTE, tiffin: 120 * MINUTE }; // needed to pack or cook

/** These don't get better by waiting: the plan rests until the customer looks at it. */
const PAUSE_ON = ["bad_address", "not_serviceable", "shop_unavailable", "shop_not_here", "account_blocked"];

type Made = { storeId: string; date: string };

/** `now` is only given by tests. */
export async function runRepeats(now = Date.now()) {
  const store = getStore();
  const began = Date.now();
  const today = slotDate(now);
  const dates = now >= istTime(today, CUTOFF_HOUR) ? [today, addDays(today, 1)] : [today];
  const jobs = (await store.runningRepeats()).flatMap((r) =>
    dates.filter((d) => wants(r, d) && (!r.days[d] || r.days[d].state === "making")).map((date) => ({ r, date })),
  );
  const made: Made[] = [];
  let failed = 0;
  if (jobs.length) {
    const off = await daysOff();
    const next = async () => {
      for (let j = jobs.shift(); j && Date.now() - began < ROUND_MS; j = jobs.shift()) {
        try {
          const m = await makeDay(j.r, j.date, off, now);
          if (m) made.push(m);
        } catch (e) {
          failed++;
          console.error("[repeats] a day could not be made", e);
          await release(j.r.id, j.date).catch(() => {});
          await noteProblem("server", "Daily deliveries", `An order could not be made: ${(e as Error).message}`);
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
  }
  for (const key of new Set(made.map((m) => `${m.storeId}|${m.date}`))) {
    const [storeId, date] = key.split("|");
    alertPlanned(storeId, made.filter((m) => m.storeId === storeId && m.date === date).length, date > today);
  }
  return { made: made.length, failed, left: jobs.length };
}

/** At most one round a minute; for the places that call it in passing. Never throws. */
export async function runRepeatsSoon() {
  try {
    if ((await getStore().hit("repeat-round", MINUTE, 1)).ok) await runRepeats();
  } catch (e) {
    console.error("[repeats] round failed", e);
  }
}

const setDay = (id: string, date: string, day: RepeatDay, more?: Partial<RepeatRecord>) =>
  getStore().changeRepeat(id, null, (r) => ({ ...r, ...more, days: { ...r.days, [date]: day } }));

const release = (id: string, date: string) =>
  getStore().changeRepeat(id, null, (r) => {
    const days = { ...r.days };
    if (days[date]?.state === "making") delete days[date];
    return { ...r, days };
  });

async function makeDay(plan: RepeatRecord, date: string, off: Record<string, string[]>, now: number): Promise<Made | null> {
  const store = getStore();
  const w = windowOf(plan.window)!;
  const latest = istTime(date, w.from) - LEAD_MS[plan.kind];
  const final = now >= istTime(addDays(date, -1), FINAL_HOUR);

  // Claimed first, so that no other round makes it too, and a skip at the same moment is seen by one of us.
  let mine = false;
  let again = false;
  const r = await store.changeRepeat(plan.id, null, (r) => {
    const d = r.days[date];
    mine = !r.stoppedAt && wants(r, date) && (!d || (d.state === "making" && Date.now() - d.at > STUCK_MS));
    again = !!d;
    return mine ? { ...r, days: { ...r.days, [date]: { state: "making", at: Date.now() } } } : r;
  });
  if (!r || !mine) return null;
  const storeId = await sellerIdOf(r);

  const ordered = async (o: Pick<OrderRecord, "id" | "total">) => {
    await setDay(r.id, date, { state: "ordered", at: Date.now(), orderId: o.id }, { total: o.total });
    return { storeId, date };
  };
  if (again) {
    // The round before stopped somewhere after claiming it: maybe the order is there.
    const o = (await store.listOrders(r.userId, 100)).find((o) => o.repeat?.id === r.id && o.repeat.date === date);
    if (o) return ordered(o);
  }
  const tomorrow = date > slotDate(now);
  const day = { en: tomorrow ? "tomorrow" : "today", te: tomorrow ? "రేపు" : "ఈరోజు" };
  const missed = async (why: string, pause: boolean) => {
    await setDay(r.id, date, { state: "missed", at: Date.now(), why }, pause ? { pause: { from: addDays(date, 1), why } } : undefined);
    await notifyRepeat(r.userId, {
      title: pause ? "Your daily delivery is paused" : `No delivery ${day.en}`,
      body: `${why} You pay nothing for ${day.en}.${pause ? " Open Daily deliveries to start it again." : ""}`,
      titleTe: pause ? "మీ రోజువారీ డెలివరీ ఆగింది" : `${day.te} డెలివరీ లేదు`,
      bodyTe: `${whyTe(why)} ${day.te} మీరు ఏమీ చెల్లించనవసరం లేదు.${pause ? " మళ్లీ మొదలుపెట్టడానికి రోజువారీ డెలివరీలు తెరవండి." : ""}`,
    });
    return null;
  };

  if (off[storeId]?.includes(date)) return missed("The store is not delivering on this day.", false);
  if (now > latest) {
    await noteProblem("server", "Daily deliveries", "A day passed without its order being made");
    return missed("We could not make your order in time. We are sorry.", false);
  }
  const user = await store.findUser(r.userId);
  if (!user) {
    await store.changeRepeat(r.id, null, (r) => ({ ...r, stoppedAt: Date.now() }));
    return null;
  }

  // Nobody at the door last time: don't cook or pack again until the customer says so.
  const last = Object.keys(r.days).filter((d) => d < date && r.days[d].orderId).sort().pop();
  const before = last ? await store.findOrder(r.days[last].orderId!) : null;
  if (before?.dispatch?.failed && before.dispatch.failed.at > (r.resumedAt ?? 0)) return missed("Our rider could not give you the last order.", true);

  // What can be sent. Dishes are cooked for the day, so tonight's "sold out" says nothing about them.
  const ids = Object.keys(r.items).map(Number);
  const find = await productLookup(ids, storeId);
  const stock = await store.stock([...new Set(ids.map(baseId))], storeId);
  const items: Record<number, number> = {};
  const unstocked: number[] = [];
  const short: string[] = [];
  for (const id of ids) {
    const p = find(id);
    if (!p || !forCustomers(p) || (w.meal && !p.tiffin?.includes(w.meal))) {
      short.push(p?.name ?? "One item");
      continue;
    }
    if (w.meal && p.uncounted) {
      items[id] = r.items[id];
      unstocked.push(baseId(id));
      continue;
    }
    const have = p.optionOff ? 0 : Math.min(r.items[id], stock[baseId(id)] ?? 0);
    stock[baseId(id)] = (stock[baseId(id)] ?? 0) - have;
    if (have) items[id] = have;
    if (have < r.items[id]) short.push(p.name);
  }
  if (short.length && !final) {
    await release(r.id, date); // the store has until 10 PM to put it on the shelf
    return null;
  }
  if (!Object.keys(items).length) return missed(`${short.join(", ")}: not available.`, false);

  let o: Awaited<ReturnType<typeof placePlanned>>;
  try {
    o = await placePlanned(
      user,
      { items, address: r.to.text, pincode: r.to.pincode, spot: r.to.spot, areaId: r.areaId, note: r.note },
      { id: r.id, slot: { date, window: r.window }, unstocked, contact: { name: r.to.name, phone: r.to.phone } },
    );
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    if (PAUSE_ON.includes(e.code)) return missed(e.message, true);
    // Sold out a moment ago, the area is paused...: try again until it is settled.
    if (!final || e.code === "out_of_stock") {
      await release(r.id, date);
      return null;
    }
    return missed(e.message, false);
  }
  const done = await ordered(o);
  const names = (te: boolean) => o.lines.map((l) => `${l.qty} × ${l.name}`).join(", ") + (short.length ? (te ? `. దొరకనివి: ${short.join(", ")}` : `. Not available: ${short.join(", ")}`) : "");
  const dearer = !short.length && o.total > r.total;
  const end = r.until === date;
  await notifyRepeat(
    r.userId,
    {
      title: `Coming ${day.en}, ${r.window} · ₹${o.total}`,
      body: `${names(false)}. Pay ₹${o.total} at the door.${dearer ? ` The price went up from ₹${r.total}.` : ""} Don't need it? You can still cancel until the store starts on it.${end ? " This is the last day of your plan." : ""}`,
      titleTe: `${day.te} వస్తుంది, ${r.window} · ₹${o.total}`,
      bodyTe: `${names(true)}. డెలివరీ సమయంలో ₹${o.total} చెల్లించండి.${dearer ? ` ధర ₹${r.total} నుండి పెరిగింది.` : ""} వద్దా? స్టోర్ మొదలుపెట్టే వరకు రద్దు చేయవచ్చు.${end ? " ఇది మీ ప్లాన్‌లో చివరి రోజు." : ""}`,
    },
    o.id,
  );
  return done;
}

const TE: Record<string, string> = {
  "The store is not delivering on this day.": "ఈ రోజు స్టోర్ డెలివరీ చేయడం లేదు.",
  "We could not make your order in time. We are sorry.": "మీ ఆర్డర్‌ను సమయానికి చేయలేకపోయాం. క్షమించండి.",
  "Our rider could not give you the last order.": "మా రైడర్ గత ఆర్డర్‌ను మీకు అందించలేకపోయారు.",
};
const whyTe = (why: string) => TE[why] ?? (why.endsWith(": not available.") ? why.replace(": not available.", ": దొరకలేదు.") : why);
