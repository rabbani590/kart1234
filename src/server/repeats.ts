// Repeating deliveries: milk, eggs and bananas every morning, or a restaurant's tiffin every day.
// A plan is not a payment: each evening the next day's order is made from it (repeat-run.ts), and
// that order is paid at the door like any other. A day that is skipped, paused or not possible
// never becomes an order, so there is nothing to charge.
import { slotDate } from "@/lib/delivery-slot";
import { COD_LIMIT } from "@/lib/checkout/payments";
import { areaForAddress, notServedText } from "@/lib/data/serviceability";
import {
  addDays, CUTOFF_HOUR, DAILY_WINDOWS, firstOpenDay, isDate, istTime, MAX_REPEATS, MEAL_WINDOWS, MEALS, wants, windowOf,
  type DayView, type RepeatOptions, type RepeatPlan, type RepeatView,
} from "@/lib/repeats";
import { baseId, forCustomers, NOT_COUNTED, shopIdOf } from "@/lib/shops";
import { withinHours } from "@/lib/store-rules";
import { checkNotBlocked } from "./blocked";
import { areaById, storeCatalog, shopFor } from "./catalog";
import { getStore, newId, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { cancelOrder, customerCanCancel, formatAddress, parseItems, quote } from "./orders";
import { getSettings } from "./settings";
import { itemView, productLookup, shopItems } from "./shop-items";
import { shopList } from "./shops";
import type { RepeatRecord } from "./store/repeats";
import { MAIN_STORE, statusOf } from "./store/types";
import { allStores, storeById, storeForArea } from "./stores";
import { parseAddress } from "./users";

const AHEAD = 14; // days shown
const KEEP = 62; // days remembered

/** Who gets the orders of this plan. */
export const sellerIdOf = async (r: Pick<RepeatPlan, "shopId" | "areaId">) => r.shopId ?? (await storeForArea(r.areaId)).id;

// ---------- Days a store doesn't deliver ----------

const OFF_KEY = "repeat_days_off";
type DaysOff = Record<string, string[]>; // store id -> dates

export const daysOff = async (): Promise<DaysOff> => (await getStore().getDoc<DaysOff>(OFF_KEY)) ?? {};

/** The store delivers no repeating orders on this date. Orders already made for it stay, so they are cancelled one by one. */
export async function setDayOff(storeId: string, date: string, off: unknown, now = Date.now()) {
  if (typeof off !== "boolean") throw new ApiError(400, "bad_field", "off must be true or false.");
  if (!isDate(date) || date < firstOpenDay(now) || date > addDays(slotDate(now), 60)) throw new ApiError(400, "bad_date", "Pick a day whose orders are not made yet.");
  await getStore().updateDoc<DaysOff, void>(OFF_KEY, (cur) => {
    const mine = new Set((cur?.[storeId] ?? []).filter((d) => d >= slotDate(now)));
    if (off) mine.add(date);
    else mine.delete(date);
    return { value: { ...cur, [storeId]: [...mine].sort() }, result: undefined };
  });
}

// ---------- What can be ordered ----------

const DAILY = /\b(eggs?|milk|bananas?|sprouts?|curd|bread|paneer|soya|chana)\b/i;
const FIRST = [/\beggs?\b/i, /\bmilk\b/i, /\bbananas?\b/i, /\bsprouts?\b/i];

/** Everything the "start a daily delivery" screen needs. */
export async function repeatOptions(areaId: string | null, now = Date.now()): Promise<RepeatOptions> {
  const area = areaId ? areaById(areaId) : null;
  const [settings, catalog, near] = await Promise.all([getSettings(), shopFor(area?.id).then((id) => storeCatalog(id)), shopList({ areaId: area?.id, kind: "restaurant" })]);
  const always = settings.openHour === settings.closeHour;
  const rank = (name: string) => {
    const i = FIRST.findIndex((x) => x.test(name));
    return i < 0 ? FIRST.length : i;
  };
  const tiffins = await Promise.all(
    near.shops.map(async (s) => ({
      shop: { id: s.id, name: s.name, logo: s.logo, icon: s.icon, rating: s.rating, ratingCount: s.ratingCount },
      items: (await shopItems(s.id)).filter((p) => p.tiffin?.length && forCustomers(p)).map((p) => itemView(p, { [p.id]: NOT_COUNTED })), // cooked for the day: tonight's stock says nothing
    })),
  );
  return {
    firstDay: firstOpenDay(now),
    cutoffHour: CUTOFF_HOUR,
    windows: DAILY_WINDOWS.filter((w) => always || withinHours(w.from, settings.openHour, settings.closeHour)).map((w) => w.label),
    meals: MEALS.map((m) => ({ meal: m, window: MEAL_WINDOWS[m].label })),
    daily: catalog.products
      .filter((p) => DAILY.test(p.name) && ["dairy-breakfast", "fruits-vegetables", "bakery"].includes(p.category))
      .sort((a, b) => rank(a.name) - rank(b.name))
      .slice(0, 24)
      .map((p) => ({ id: p.id, name: p.name, unit: p.unit, icon: p.icon, price: p.price })),
    tiffins: tiffins.filter((x) => x.items.length),
  };
}

// ---------- Making and changing a plan ----------

type Fields = Pick<RepeatPlan, "kind" | "shopId" | "items" | "weekdays" | "window" | "from" | "until" | "to" | "areaId" | "note">;

function parseDays(v: unknown) {
  if (!Array.isArray(v) || !v.length || v.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) throw new ApiError(400, "bad_field", "Pick at least one day of the week.");
  return [...new Set(v as number[])].sort();
}

function parseTo(user: UserRecord, body: Record<string, unknown>): RepeatPlan["to"] {
  const saved = body.addressId ? user.addresses.find((a) => a.id === body.addressId) : undefined;
  if (body.addressId && !saved) throw new ApiError(400, "bad_address", "That address was not found. Pick another one.");
  if (!saved && (!body.address || typeof body.address !== "object")) throw new ApiError(400, "bad_address", "Pick an address.");
  const a = saved ?? { id: "", ...parseAddress(body.address as Record<string, unknown>) };
  return { text: `${a.label} · ${formatAddress(a)}`, name: a.name, phone: a.phone, pincode: a.pincode, ...(a.spot ? { spot: a.spot } : {}) };
}

/** The fields that were sent, on top of the plan as it is; a new plan needs them all. */
async function parsePlan(user: UserRecord, body: Record<string, unknown>, old: RepeatRecord | null, now: number): Promise<Fields> {
  const items = body.items === undefined && old ? old.items : await parseItems(body.items, true);
  const shopId = shopIdOf(Number(Object.keys(items)[0])) ?? undefined;
  const window = body.window === undefined && old ? old.window : str(body.window, "window", { max: 20 });
  const w = windowOf(window);
  if (!w || !!w.meal !== !!shopId) throw new ApiError(400, "bad_window", "Pick a delivery time.");
  if (w.meal) {
    const find = await productLookup(Object.keys(items).map(Number));
    const not = Object.keys(items).map((id) => find(Number(id))!).find((p) => !p.tiffin?.includes(w.meal!));
    if (not) throw new ApiError(409, "not_a_tiffin", `${not.name} is not offered every day for ${w.meal}.`);
  }
  const to = body.addressId === undefined && body.address === undefined && old ? old.to : parseTo(user, body);
  const area = areaForAddress(to.pincode, to.text, typeof body.areaId === "string" ? body.areaId : (old?.areaId ?? ""));
  if (!area) throw new ApiError(400, "not_serviceable", notServedText(to.pincode));
  const first = firstOpenDay(now);
  let from = old?.from ?? first;
  if (body.from !== undefined) {
    if (!isDate(body.from) || body.from > addDays(first, 60)) throw new ApiError(400, "bad_date", "Pick a start day in the next two months.");
    if (body.from < first && body.from !== old?.from) throw new ApiError(409, "too_late", "It is too late for that day. Pick a later start day.", { firstDay: first });
    from = body.from;
  }
  let until = old?.until;
  if (body.until !== undefined) {
    if (body.until !== null && (!isDate(body.until) || body.until < from || body.until < slotDate(now) || body.until > addDays(first, 366))) throw new ApiError(400, "bad_date", "The last day must be after the first day, within a year.");
    until = body.until ?? undefined;
  }
  const note = body.note === undefined && old ? old.note : str(body.note, "note", { max: 120, required: false }) || undefined;
  return {
    kind: shopId ? "tiffin" : "daily",
    shopId,
    items,
    weekdays: body.weekdays === undefined && old ? old.weekdays : parseDays(body.weekdays ?? [0, 1, 2, 3, 4, 5, 6]),
    window,
    from,
    until,
    to,
    areaId: area.id,
    note,
  };
}

/** What one day costs, with the checks an order for that day will get. */
async function dayBill(p: Fields, now: number) {
  const day = p.from > firstOpenDay(now) ? p.from : firstOpenDay(now);
  const bill = await quote({ items: p.items, areaId: p.areaId, planned: true }, istTime(day, windowOf(p.window)!.from));
  const area = areaById(p.areaId)!;
  if (bill.store.local && !bill.store.delivers) throw new ApiError(409, "shop_not_here", `${bill.store.name} doesn't deliver to ${area.name}. Pick another address or another shop.`);
  if (!bill.store.open) throw new ApiError(409, "store_closed", `${bill.store.name} is not open at that time. Pick another delivery time.`);
  if (bill.total > COD_LIMIT) throw new ApiError(400, "cod_limit", `One day can cost up to ₹${COD_LIMIT}, because it is paid at the door.`);
  return bill;
}

const billView = (b: Awaited<ReturnType<typeof quote>>) => ({ subtotal: b.subtotal, delivery: b.delivery, fees: b.fees.map(({ label, amount }) => ({ label, amount })), total: b.total });

/** The bill for one day of a plan that is still being put together, or of the change to plan `id`. */
export async function quoteRepeat(user: UserRecord, body: Record<string, unknown>, now = Date.now()) {
  const old = body.id === undefined ? null : await mine(user, str(body.id, "id", { max: 40 }));
  return billView(await dayBill(await parsePlan(user, body, old, now), now));
}

function agree(body: Record<string, unknown>, total: number) {
  if (typeof body.expectedTotal === "number" && body.expectedTotal !== total) throw new ApiError(409, "price_changed", `Prices changed: one day is now ₹${total}. Please check and try again.`, { total });
}

export async function addRepeat(user: UserRecord, body: Record<string, unknown>, now = Date.now()) {
  await checkNotBlocked(user.id);
  const p = await parsePlan(user, body, null, now);
  const { total } = await dayBill(p, now);
  agree(body, total);
  const r: RepeatRecord = { id: newId("rep"), userId: user.id, createdAt: now, ...p, total, days: {} };
  if (!(await getStore().addRepeat(r, MAX_REPEATS))) throw new ApiError(409, "too_many", `You can have ${MAX_REPEATS} repeating deliveries. Stop one first.`);
  return one(user, r, now);
}

/** A change made after the evening cut-off must not bring a delivery nobody expected any more: those days stay without one. */
function settled(old: RepeatRecord, next: RepeatRecord, now: number): RepeatRecord {
  const days = { ...next.days };
  for (const date of [slotDate(now), slotDate(now, 1)]) {
    if (date < firstOpenDay(now) && !days[date] && !wants(old, date) && wants(next, date)) days[date] = { state: "skipped", at: now };
  }
  for (const date of Object.keys(days)) if (date < addDays(slotDate(now), -KEEP)) delete days[date];
  return { ...next, days };
}

const missing = () => new ApiError(404, "not_found", "This repeating delivery was not found.");

async function change(user: UserRecord, id: string, now: number, fn: (r: RepeatRecord) => RepeatRecord) {
  const r = await getStore().changeRepeat(id, user.id, (r) => {
    if (r.stoppedAt) throw missing();
    return settled(r, fn(r), now);
  });
  if (!r) throw missing();
  return r;
}

const mine = async (user: UserRecord, id: string) => {
  const r = (await getStore().repeatsOf(user.id)).find((x) => x.id === id);
  if (!r) throw missing();
  return r;
};

/**
 * Changes a plan from the next open day on: { items, weekdays, window, from, until, addressId | address, note },
 * or pauses it: { pause: { from?, until? } }, or starts it again: { pause: null }.
 */
export async function editRepeat(user: UserRecord, id: string, body: Record<string, unknown>, now = Date.now()) {
  const old = await mine(user, id);
  if (body.pause !== undefined) {
    if (body.pause === null) {
      await checkNotBlocked(user.id);
      return one(user, await change(user, id, now, (r) => ({ ...r, pause: undefined, resumedAt: now })), now);
    }
    const p = (typeof body.pause === "object" ? body.pause : {}) as Record<string, unknown>;
    const first = firstOpenDay(now);
    const from = p.from ?? first;
    if (!isDate(from) || from < first) throw new ApiError(400, "bad_date", "Pick a later day to pause from.");
    if (p.until !== undefined && p.until !== null && (!isDate(p.until) || p.until <= from || p.until > addDays(first, 366))) throw new ApiError(400, "bad_date", "The day it starts again must be after the pause begins.");
    return one(user, await change(user, id, now, (r) => ({ ...r, pause: { from, ...(p.until ? { until: p.until as string } : {}) } })), now);
  }
  const p = await parsePlan(user, body, old, now);
  const { total } = await dayBill(p, now);
  agree(body, total);
  return one(user, await change(user, id, now, (r) => ({ ...r, ...p, total })), now);
}

/** No more orders from it. An order already made for tomorrow stays; it can be cancelled like any order. */
export async function stopRepeat(user: UserRecord, id: string, now = Date.now()) {
  await change(user, id, now, (r) => ({ ...r, stoppedAt: now }));
}

/** Skips one day, or takes that back. After the evening cut-off skipping cancels the order that was made, while the store hasn't started on it. */
export async function skipDay(user: UserRecord, id: string, date: string, skip: unknown, now = Date.now()) {
  if (typeof skip !== "boolean") throw new ApiError(400, "bad_field", "skip must be true or false.");
  if (!isDate(date) || date < slotDate(now) || date > addDays(slotDate(now), 60)) throw new ApiError(400, "bad_date", "Pick one of the coming days.");
  const r = await mine(user, id);
  const day = r.days[date];
  if (skip && day?.orderId) {
    const o = await getStore().getOrder(user.id, day.orderId);
    if (o && !o.cancelledAt) await cancelOrder(user, o.id, "Skipped this day");
  }
  const next = await change(user, id, now, (r) => {
    const d = r.days[date];
    const days = { ...r.days };
    if (skip) {
      if (d?.state === "making" || (d?.orderId && d.orderId !== day?.orderId)) throw new ApiError(409, "try_again", "This day's order is being made right now. Please try again in a minute.");
      if (d?.state !== "ordered" && d?.state !== "missed") days[date] = { state: "skipped", at: now }; // a cancelled order says it itself
    } else {
      if (d?.state !== "skipped") return r;
      if (date < firstOpenDay(now)) throw new ApiError(409, "too_late", "It is too late to add this day again.");
      delete days[date];
    }
    return { ...r, days };
  });
  return one(user, next, now);
}

// ---------- What the customer sees ----------

export async function listRepeats(user: UserRecord, now = Date.now()) {
  const list = await getStore().repeatsOf(user.id);
  if (!list.length) return [];
  const [orders, off] = await Promise.all([planOrders(user.id), daysOff()]);
  return Promise.all(list.map((r) => view(r, orders, off, now)));
}

/** What this customer gets by itself anyway, by product id (sizes and choices left out). Paused plans don't count. */
export async function repeatedProducts(userId: string, now = Date.now()): Promise<Set<number>> {
  const today = slotDate(now);
  const running = (await getStore().repeatsOf(userId)).filter((r) => !(r.until && r.until < today) && !(r.pause && !r.pause.until));
  return new Set(running.flatMap((r) => Object.keys(r.items).map((id) => baseId(Number(id)))));
}

const planOrders = async (userId: string) => new Map((await getStore().listOrders(userId, 400)).filter((o) => o.repeat).map((o) => [o.id, o]));

async function one(user: UserRecord, r: RepeatRecord, now: number) {
  const [orders, off] = await Promise.all([planOrders(user.id), daysOff()]);
  return view(r, orders, off, now);
}

const paidFor = (o: OrderRecord) => o.total - (o.packRefund ?? 0);

function dayView(r: RepeatRecord, date: string, orders: Map<string, OrderRecord>, off: string[], now: number): DayView | null {
  const d = r.days[date];
  if (d?.orderId) {
    const o = orders.get(d.orderId);
    const s = o && statusOf(o);
    const base = { date, orderId: d.orderId, ...(o ? { total: paidFor(o) } : {}) };
    if (s === "cancelled") return { ...base, state: "cancelled" };
    if (s === "delivered") return { ...base, state: "delivered" };
    return { ...base, state: "ordered", ...(o && customerCanCancel(o) ? { can: "skip" as const } : {}) };
  }
  if (d?.state === "missed") return { date, state: "missed", why: d.why };
  if (d?.state === "skipped") return { date, state: "skipped", ...(date >= firstOpenDay(now) ? { can: "undo" as const } : {}) };
  if (d?.state === "making") return { date, state: "planned" };
  if (date < slotDate(now)) return null;
  if (!wants(r, date)) return wants({ ...r, pause: undefined }, date) ? { date, state: "paused" } : null;
  return off.includes(date) ? { date, state: "off" } : { date, state: "planned", can: "skip" };
}

async function view(r: RepeatRecord, orders: Map<string, OrderRecord>, off: DaysOff, now: number): Promise<RepeatView> {
  const storeId = await sellerIdOf(r);
  const ids = Object.keys(r.items).map(Number);
  const [find, shop] = await Promise.all([productLookup(ids, storeId), r.shopId ? storeById(r.shopId) : null]);
  const today = slotDate(now);
  let bill: RepeatView["bill"] = null;
  let problem: string | null = null;
  try {
    bill = billView(await dayBill(r, now));
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    problem = e.message;
  }
  const day = (date: string) => dayView(r, date, orders, off[storeId] ?? [], now);
  const month = [...orders.values()].filter((o) => o.repeat!.id === r.id && o.repeat!.date.startsWith(today.slice(0, 7)) && statusOf(o) === "delivered");
  return {
    id: r.id,
    kind: r.kind,
    shop: r.shopId ? { id: r.shopId, name: shop?.name ?? "" } : null,
    lines: ids.flatMap((id) => {
      const p = find(id);
      return p ? [{ productId: id, name: p.name, unit: p.unit, icon: p.icon, ...(p.photo ? { photo: p.photo } : {}), price: p.price, qty: r.items[id] }] : [];
    }),
    weekdays: r.weekdays,
    window: r.window,
    from: r.from,
    until: r.until ?? null,
    ended: !!r.until && r.until < today,
    to: r.to,
    note: r.note ?? "",
    bill,
    problem,
    pause: r.pause && !(r.pause.until && r.pause.until <= today) ? { from: r.pause.from, until: r.pause.until ?? null, why: r.pause.why ?? null } : null,
    days: Array.from({ length: AHEAD }, (_, i) => day(addDays(today, i))).filter((d): d is DayView => !!d),
    past: Object.keys(r.days).filter((d) => d < today).sort().reverse().slice(0, 31).flatMap((d) => day(d) ?? []),
    month: { delivered: month.length, paid: month.reduce((n, o) => n + paidFor(o), 0) },
  };
}

// ---------- What stores and riders see ----------

const COMING_DAYS = 8; // today and a week

type Coming = {
  date: string;
  off: boolean; // the store doesn't deliver on this day
  made: boolean; // the evening before has passed: the orders are being made or are there
  windows: {
    window: string;
    deliveries: number;
    items: { productId: number; name: string; unit: string; icon: string; qty: number; stock: number | null }[]; // stock null: not counted
    areas: { name: string; deliveries: number }[];
    customers?: { name: string; phone: string; area: string; items: string; orderId: string | null }[]; // for the store only
  }[];
};

/**
 * The coming week of repeating deliveries: how many, what to buy or cook, and where to.
 * storeId: one store's own. fleetId: what riders of that store bring, local shops' tiffins included.
 */
export async function comingDays(q: { storeId?: string; fleetId?: string }, now = Date.now()): Promise<Coming[]> {
  const today = slotDate(now);
  const [all, off, recent] = await Promise.all([getStore().runningRepeats(), daysOff(), getStore().ordersSince(now - 48 * 3600_000)]);
  const orders = new Map(recent.filter((o) => o.repeat).map((o) => [o.id, o]));
  const plans: { r: RepeatRecord; storeId: string }[] = [];
  for (const r of all) {
    const storeId = await sellerIdOf(r);
    if (q.storeId && storeId !== q.storeId) continue;
    if (q.fleetId && (await storeForArea(r.areaId)).id !== q.fleetId) continue;
    plans.push({ r, storeId });
  }
  const dates = Array.from({ length: COMING_DAYS }, (_, i) => addDays(today, i));
  const lookups = new Map<string, Awaited<ReturnType<typeof productLookup>>>();
  const stocks = new Map<string, Record<number, number>>();
  for (const id of new Set(plans.map((p) => p.storeId))) {
    const ids = [...new Set(plans.filter((p) => p.storeId === id).flatMap((p) => Object.keys(p.r.items).map(Number)))];
    lookups.set(id, await productLookup(ids, id));
    if (q.storeId) stocks.set(id, await getStore().stock([...new Set(ids.map(baseId))], id));
  }
  return dates.map((date) => {
    const windows = new Map<string, Coming["windows"][number]>();
    for (const { r, storeId } of plans) {
      const d = r.days[date];
      const o = d?.orderId ? orders.get(d.orderId) : undefined;
      const comes = d ? d.state === "making" || (d.state === "ordered" && !!o && statusOf(o) !== "cancelled") : wants(r, date) && !off[storeId]?.includes(date);
      if (!comes) continue;
      let w = windows.get(r.window);
      if (!w) windows.set(r.window, (w = { window: r.window, deliveries: 0, items: [], areas: [], ...(q.storeId ? { customers: [] } : {}) }));
      w.deliveries++;
      const area = areaById(r.areaId)?.name ?? "";
      const a = w.areas.find((x) => x.name === area);
      if (a) a.deliveries++;
      else w.areas.push({ name: area, deliveries: 1 });
      const find = lookups.get(storeId)!;
      const lines = o ? o.lines.map((l) => ({ id: l.productId, qty: l.qty, name: l.name, unit: l.unit, icon: l.icon, uncounted: !!l.unstocked })) : Object.entries(r.items).flatMap(([id, qty]) => {
        const p = find(Number(id));
        return p ? [{ id: Number(id), qty, name: p.name, unit: p.unit, icon: p.icon, uncounted: !!p.uncounted }] : [];
      });
      for (const l of lines) {
        const row = w.items.find((x) => x.productId === l.id);
        if (row) row.qty += l.qty;
        else w.items.push({ productId: l.id, name: l.name, unit: l.unit, icon: l.icon, qty: l.qty, stock: l.uncounted || !q.storeId ? null : (stocks.get(storeId)?.[baseId(l.id)] ?? 0) });
      }
      w.customers?.push({ name: r.to.name, phone: r.to.phone, area, items: lines.map((l) => `${l.qty} × ${l.name} (${l.unit})`).join(", "), orderId: d?.orderId ?? null });
    }
    return {
      date,
      off: !!off[q.storeId ?? q.fleetId ?? MAIN_STORE]?.includes(date),
      made: date < firstOpenDay(now),
      windows: [...windows.values()].sort((a, b) => windowOf(a.window)!.from - windowOf(b.window)!.from),
    };
  });
}

/** For the admin: the stores that have repeating deliveries, and the coming week of one of them. */
export async function adminComing(storeId: string | null, now = Date.now()) {
  const [all, stores] = await Promise.all([getStore().runningRepeats(), allStores()]);
  const count = new Map<string, number>([[MAIN_STORE, 0]]);
  for (const r of all) {
    if (r.until && r.until < slotDate(now)) continue;
    const id = await sellerIdOf(r);
    count.set(id, (count.get(id) ?? 0) + 1);
  }
  const id = storeId ?? MAIN_STORE;
  return {
    storeId: id,
    stores: [...count].map(([id, plans]) => ({ id, name: stores.find((s) => s.id === id)?.name ?? "Pakkinti Basket main store", plans })),
    days: await comingDays({ storeId: id }, now),
  };
}
