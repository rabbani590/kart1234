// "Running low?": tells a customer when something they buy regularly is about to run out, worked
// out from their own past orders (src/lib/running-low.ts). On the home page unless they switch it
// off; as a message to the inbox and the phone only if they ask for that.
import { isShopItem } from "@/lib/shops";
import { DAY, habitsOf, needKey, type Bought, type Habit } from "@/lib/running-low";
import { packAmount } from "@/lib/ration";
import { shopFor, storeCatalog, withStock, type ApiProduct } from "./catalog";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { notifyRunningLow } from "./notify";
import { repeatedProducts } from "./repeats";
import type { LowState } from "./store/running-low";

const ORDERS = 400; // a daily delivery alone makes 30 a month
const HISTORY_MS = 400 * DAY;
const LATER_MS = 7 * DAY;
const QUIET_MS = 3 * DAY; // at most one message in this time
const ROUND = 300; // customers looked at in one round of messages
const AT_ONCE = 5;

/** What an order really brought home: not cancelled, not for someone else, not a daily delivery, without what was missing. */
function boughtIn(o: OrderRecord, groupOf: (id: number) => string | undefined): Bought[] {
  if (o.cancelledAt || o.shop || o.forOther || o.repeat) return [];
  return o.lines.flatMap((l) => {
    const qty = l.qty - (o.fulfilment?.lines[l.productId]?.missing ?? 0);
    return qty > 0 && !isShopItem(l.productId) ? [{ at: o.placedAt, productId: l.productId, group: groupOf(l.productId) ?? l.slug, name: l.name, unit: l.unit, qty }] : [];
  });
}

async function look(userId: string, areaId?: string | null) {
  const store = getStore();
  const [state, orders, family, repeated] = await Promise.all([store.lowState(userId), store.listOrders(userId, ORDERS), store.familyOf(userId), repeatedProducts(userId)]);
  const area = areaId || orders.find((o) => !o.shop && !o.forOther)?.areaId;
  const shop = await shopFor(area);
  const { products, byId } = await storeCatalog(shop);
  const groupOf = (id: number) => byId.get(id)?.group;
  const since = Date.now() - HISTORY_MS;
  const own = orders.filter((o) => o.placedAt > since).flatMap((o) => boughtIn(o, groupOf));
  // Rice that another family member bought is in the same kitchen. Only this person's own needs are
  // listed, so a member doesn't learn what the others order.
  const mine = new Map<string, Set<number>>();
  for (const b of own) mine.set(needKey(b.name, b.group), (mine.get(needKey(b.name, b.group)) ?? new Set()).add(b.at));
  const seen = new Set(orders.map((o) => o.id));
  const others = family ? (await store.memberOrders(family.members.map((m) => m.id), ORDERS)).filter((o) => !seen.has(o.id) && o.placedAt > since).flatMap((o) => boughtIn(o, groupOf)) : [];
  const ownNeeds = others.filter((b) => (mine.get(needKey(b.name, b.group))?.size ?? 0) >= 2);
  const habits = habitsOf([...own, ...ownNeeds]).filter((h) => (mine.get(h.key)?.size ?? 0) >= 2);

  const stock = habits.length ? await store.stock(undefined, shop) : {};
  /** The same product again, or the nearest pack of the same thing that is in stock; null when there is none. */
  const buy = (h: Habit): ApiProduct | null => {
    const same = byId.get(h.productId);
    if (same && needKey(same.name, same.group) === h.key && (stock[same.id] ?? 0) > 0) return withStock(same, stock);
    const size = packAmount(same?.unit ?? "")?.n ?? 0;
    const far = (u: string) => Math.abs((packAmount(u)?.n ?? 0) - size);
    const [other] = products.filter((p) => (stock[p.id] ?? 0) > 0 && needKey(p.name, p.group) === h.key).sort((a, b) => far(a.unit) - far(b.unit));
    return other ? withStock(other, stock) : null;
  };
  const now = Date.now();
  const comesAnyway = new Set([...repeated].flatMap((id) => (byId.has(id) ? [needKey(byId.get(id)!.name, byId.get(id)!.group)] : [])));
  const active = habits.filter((h) => !comesAnyway.has(h.key) && !state.never?.[h.key] && now < h.lateAt);
  const isLow = (h: Habit) => now >= h.soonAt && !((state.later?.[h.key] ?? 0) > now);
  return { state, habits, low: active.filter(isLow), next: active.filter((h) => !isLow(h)), buy, started: own.length > 0 };
}

export async function runningLowView(user: UserRecord, areaId?: string | null) {
  const { state, low, next, buy, started } = await look(user.id, areaId);
  const show = (h: Habit) => {
    const product = buy(h);
    return { key: h.key, name: h.name, icon: product?.icon ?? null, product, qty: product ? Math.min(h.qty, product.stock, 20) : h.qty, everyDays: h.everyDays, lastAt: h.lastAt, dueAt: Math.round(h.dueAt) };
  };
  return {
    on: !state.off,
    alerts: !!state.alerts,
    items: state.off ? [] : low.map(show),
    next: state.off ? [] : next.map(show),
    never: Object.entries(state.never ?? {}).map(([key, name]) => ({ key, name })),
    learning: !low.length && !next.length, // not enough orders yet to know anything
    started,
  };
}

/** { on?, alerts? } switches; { later: key }, { never: key }, { again: key } for one item. */
export async function changeRunningLow(user: UserRecord, body: Record<string, unknown>) {
  for (const f of ["on", "alerts"]) if (body[f] !== undefined && typeof body[f] !== "boolean") throw new ApiError(400, "bad_field", `${f} must be true or false.`);
  const key = (f: string) => str(body[f], f, { max: 200, required: false });
  const [later, never, again] = [key("later"), key("never"), key("again")];
  const habit = later || never ? (await look(user.id)).habits.find((h) => h.key === (never || later)) : undefined;
  if ((later || never) && !habit) throw new ApiError(404, "not_found", "That item is not on the list any more.");
  await getStore().changeLow(user.id, (s) => {
    if (typeof body.on === "boolean") s.off = !body.on;
    if (typeof body.alerts === "boolean") s.alerts = body.alerts;
    if (later) s.later = { ...Object.fromEntries(Object.entries(s.later ?? {}).filter(([, at]) => at > Date.now())), [later]: Date.now() + LATER_MS };
    if (never) s.never = { ...s.never, [never]: habit!.name };
    if (again && s.never) delete s.never[again];
    return { state: s, result: undefined };
  });
}

const PRIVATE = ["personal-care", "baby-care"]; // not named on a phone's lock screen

async function remind(userId: string): Promise<boolean> {
  const { low, buy } = await look(userId);
  const ready = low.flatMap((h) => {
    const product = buy(h);
    return product ? [{ h, product }] : [];
  });
  if (!ready.length) return false;
  // Noted before sending, so that two rounds at the same time can't both send.
  const fresh = await getStore().changeLow(userId, (s: LowState) => {
    const due = ready.filter(({ h }) => s.sent?.[h.key] !== h.lastAt);
    if (!s.alerts || s.off || !due.length || Date.now() - (s.sentAt ?? 0) < QUIET_MS) return { state: s, result: [] };
    const known = new Set(low.map((h) => h.key));
    const sent = Object.fromEntries(Object.entries(s.sent ?? {}).filter(([k]) => known.has(k)));
    for (const { h } of due) sent[h.key] = h.lastAt;
    return { state: { ...s, sent, sentAt: Date.now() }, result: due };
  });
  if (!fresh.length) return false;
  await notifyRunningLow(userId, fresh.filter(({ product }) => !PRIVATE.includes(product.category)).map(({ product }) => product.name), fresh.length);
  return true;
}

/**
 * The daily round of messages. It can be called any number of times: a customer gets one message for each
 * purchase that is running out, at most one in three days, and only between 8 in the morning and 10 at night in India.
 */
export async function sendRunningLowReminders(now = Date.now()): Promise<{ sent: number }> {
  const hour = new Date(now + 5.5 * 3_600_000).getUTCHours();
  if (hour < 8 || hour >= 22) return { sent: 0 };
  const users = await getStore().lowAlertUsers(now - QUIET_MS, ROUND);
  let sent = 0;
  for (let i = 0; i < users.length; i += AT_ONCE) {
    const done = await Promise.all(users.slice(i, i + AT_ONCE).map((id) => remind(id).catch((e) => (console.error("[running low] reminder failed", e), false))));
    sent += done.filter(Boolean).length;
  }
  return { sent };
}
