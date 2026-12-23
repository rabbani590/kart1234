// Order with neighbours. One customer starts a shared order and sends the link. Each neighbour
// places a normal order of their own with the full delivery charge, and the store waits. When it
// closes (by time, when it is full, or by the starter), every order gets its share of one delivery
// charge and the difference goes back the way it was paid. So nobody ever has to pay more later,
// and whatever goes wrong in between leaves a normal order with the normal charge.
//
// Each shared order is a document "together:CODE"; "together-open" lists the ones still open.
// Nothing runs on a clock here: closeDue() is called by the pages people have open (orders, admin,
// rider app) and by the site watch.
import { randomInt } from "node:crypto";
import { DELIVERY_FEE } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";
import { storeState } from "@/lib/store-rules";
import { clockIST, MAX_HOMES, MIN_ITEMS, OPEN_MINUTES, sharedDelivery, sharesDelivery, waitsForNeighbours, type OrderTogether, type TogetherGroup } from "@/lib/together";
import { giveBack, sendRefundsSoon } from "./bank-refunds";
import { checkNotBlocked } from "./blocked";
import { areaById } from "./catalog";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { notifyOrder, notifyTogether } from "./notify";
import { alertOwner } from "./owner-alerts";
import { getSettings } from "./settings";
import { isDeleted, statusOf, storeIdOf, type OrderChange } from "./store/types";

export type Together = {
  kind: "neighbours";
  code: string;
  by: string; // user id of the starter
  areaId: string;
  startedAt: number;
  closesAt: number;
  closedAt?: number;
  homes: { userId: string; orderId: string }[]; // in the order they came; cancelled orders stay in
  final?: string[]; // the orders that share the delivery, fixed once when it closes
};
type OpenList = Record<string, { closesAt: number; by: string }>;

const OPEN = "together-open";
const KEY = (code: string) => `together:${code}`;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
export const freshCode = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
export const cleanCode = (v: unknown) => str(v, "code", { max: 20 }).toUpperCase().replace(/[^A-Z0-9]/g, "");

const load = (code: string) => getStore().getDoc<Together>(KEY(code));
const change = (code: string, fn: (g: Together) => Together) =>
  getStore().updateDoc<Together, Together>(KEY(code), (cur) => {
    if (!cur) throw notFound();
    const value = fn(cur);
    return { value, result: value };
  });
const changeOpen = (fn: (list: OpenList) => OpenList) => getStore().updateDoc<OpenList, void>(OPEN, (cur) => ({ value: fn(cur ?? {}), result: undefined }));

const notFound = () => new ApiError(404, "together_not_found", "This shared order was not found. Ask your neighbour for the link again.");
const isOpen = (g: Together, now: number) => !g.closedAt && now < g.closesAt;

async function find(v: unknown) {
  const g = await load(cleanCode(v));
  if (!g) throw notFound();
  return g;
}

/** Orders in it that were not cancelled. */
async function liveOrders(g: Together) {
  const orders = await Promise.all((g.final ?? g.homes.map((h) => h.orderId)).map((id) => getStore().findOrder(id)));
  return orders.filter((o): o is OrderRecord => !!o && !o.cancelledAt);
}

async function view(g: Together, user: UserRecord | null): Promise<TogetherGroup> {
  const [live, starter] = await Promise.all([liveOrders(g), getStore().findUser(g.by)]);
  const homes = g.final ? g.final.length : live.length;
  return {
    code: g.code,
    link: `${SITE_URL}/together?code=${g.code}`,
    areaId: g.areaId,
    areaName: areaById(g.areaId)?.name ?? "",
    startedBy: (starter && !isDeleted(starter) && starter.name?.trim().split(/\s+/)[0]) || null,
    mine: !!user && g.by === user.id,
    myOrderId: (user && live.find((o) => o.userId === user.id)?.id) || null,
    closesAt: g.closesAt,
    open: isOpen(g, Date.now()),
    homes,
    maxHomes: MAX_HOMES,
    minItems: MIN_ITEMS,
    deliveryFee: DELIVERY_FEE,
    deliveryNow: sharedDelivery(homes),
    deliveryNext: sharedDelivery(homes + 1),
  };
}

// ---------- For customers ----------

export async function startTogether(user: UserRecord, body: Record<string, unknown>) {
  await checkNotBlocked(user.id);
  const area = areaById(str(body.areaId, "areaId", { max: 60 }));
  if (!area) throw new ApiError(400, "bad_field", "Choose your delivery area first.");
  const minutes = body.minutes ?? 60;
  if (!OPEN_MINUTES.includes(minutes as never)) throw new ApiError(400, "bad_field", `minutes must be one of: ${OPEN_MINUTES.join(", ")}.`);
  await closeDue();
  const now = Date.now();
  const already = Object.entries((await getStore().getDoc<OpenList>(OPEN)) ?? {}).find(([, x]) => x.by === user.id && x.closesAt > now);
  if (already) {
    const g = await load(already[0]);
    if (g && isOpen(g, now)) return view(g, user); // one at a time; pressing twice gives the same link
  }
  const settings = await getSettings();
  const closesAt = now + (minutes as number) * 60_000;
  const state = storeState(settings, now);
  if (!state.open) throw new ApiError(409, "store_closed", `The store is closed now. We open at ${state.opensAt}.`);
  if (!storeState(settings, closesAt).open) throw new ApiError(409, "together_too_late", `The store closes at ${state.closesAt}. Choose a shorter time.`);
  if (settings.zones[area.id]?.paused) throw new ApiError(409, "zone_paused", `Deliveries to ${area.name} are paused right now. Please try again later.`);
  if (!(await getStore().hit(`together:${user.id}`, 24 * 3600_000, 10)).ok) throw new ApiError(429, "too_many", "You started many shared orders today. Please try again tomorrow.");
  const g: Together = { kind: "neighbours", code: freshCode(), by: user.id, areaId: area.id, startedAt: now, closesAt, homes: [] };
  await getStore().setDoc(KEY(g.code), g);
  await changeOpen((list) => ({ ...list, [g.code]: { closesAt, by: user.id } }));
  return view(g, user);
}

export async function seeTogether(code: unknown, user: UserRecord | null) {
  await closeDue();
  return view(await find(code), user);
}

/** The one this customer started and that is still open, or null. */
export async function myTogether(user: UserRecord) {
  await closeDue();
  const mine = Object.entries((await getStore().getDoc<OpenList>(OPEN)) ?? {}).find(([, x]) => x.by === user.id);
  const g = mine && (await load(mine[0]));
  return g && isOpen(g, Date.now()) ? view(g, user) : null;
}

/** The starter doesn't want to wait any longer. */
export async function endTogether(code: unknown, user: UserRecord) {
  const g = await find(code);
  if (g.by !== user.id) throw new ApiError(403, "forbidden", "Only the neighbour who started it can close it.");
  await closeTogether(g.code);
  return view(await find(g.code), user);
}

// ---------- Placing an order in it ----------

/** Every reason why this order can't be in the shared order, before it is placed. */
export async function checkJoin(v: unknown, user: UserRecord, o: { areaId: string; pickup: boolean; local: boolean; slot: boolean; subtotal: number }): Promise<Together> {
  const g = await find(v);
  if (!isOpen(g, Date.now())) throw new ApiError(409, "together_closed", "This shared order has closed. You can still place the order on your own.");
  if (o.pickup) throw new ApiError(409, "together_delivery", "Orders you collect yourself can't be in a shared order.");
  if (o.local) throw new ApiError(409, "together_own", "Orders from local shops can't be in a shared order yet.");
  if (o.slot) throw new ApiError(409, "together_slot", "A shared order is delivered after it closes. Another delivery time can't be picked.");
  if (o.areaId !== g.areaId) throw new ApiError(409, "together_area", `This shared order is only for ${areaById(g.areaId)?.name ?? "another area"}. Pick an address there, or order on your own.`);
  if (o.subtotal < MIN_ITEMS) throw new ApiError(409, "together_min", `Add items for at least ₹${MIN_ITEMS} to order with neighbours.`);
  const live = await liveOrders(g);
  if (live.some((x) => x.userId === user.id)) throw new ApiError(409, "together_twice", "You already have an order in this shared order. Each home can place one.");
  if (live.length >= MAX_HOMES) throw new ApiError(409, "together_full", `This shared order is full (${MAX_HOMES} homes). You can still place the order on your own.`);
  return g;
}

/** Puts a placed order in. If it closed or filled up in the same moment, the order goes on its own. Answers with the order as it is now. */
export async function joinTogether(o: OrderRecord): Promise<OrderRecord> {
  const code = o.together!.code;
  let homes = 0;
  try {
    const g = await find(code);
    const live = new Set((await liveOrders(g)).map((x) => x.id));
    const now = await change(code, (cur) => {
      const here = cur.homes.filter((h) => live.has(h.orderId) || !g.homes.some((x) => x.orderId === h.orderId)); // came in meanwhile: still counts
      if (!isOpen(cur, Date.now()) || here.length >= MAX_HOMES || here.some((h) => h.userId === o.userId)) return cur;
      homes = here.length + 1;
      return { ...cur, homes: [...cur.homes, { userId: o.userId, orderId: o.id }] };
    });
    if (homes >= MAX_HOMES) await closeTogether(now.code);
  } catch (e) {
    // The order is placed. If it isn't in the list, release() lets it go on its own when the time is over.
    console.error(`[together] #${o.id} could not be put in ${code}`, e);
    return o;
  }
  if (!homes) await alone(o.id);
  return (await getStore().findOrder(o.id)) ?? o;
}

// ---------- Closing ----------

/** One order's part, once. Khata and cash orders simply cost less; paid ones get the difference back. */
function settled(o: OrderRecord, homes: number, place: number): OrderChange {
  const t: OrderTogether = { ...o.together!, closesAt: Math.min(o.together!.closesAt, Date.now()), homes, place };
  const back = homes > 1 && !t.free ? Math.min(Math.max(0, o.delivery - sharedDelivery(homes)), o.total) : 0;
  if (!back) return { order: { ...o, together: t } };
  const order: OrderRecord = { ...o, together: { ...t, back }, delivery: o.delivery - back, total: o.total - back };
  // What is owed on a khata is worked out from the order's total, so nothing has to be paid back there.
  if (!o.paid) return { order };
  return giveBack(order, back, `Shared delivery, order #${o.id}`);
}

async function settle(id: string, homes: number, place: number) {
  let done = false;
  const o = await getStore().changeOrder(id, null, (o) => {
    done = !!o.together && o.together.homes === undefined && !o.cancelledAt;
    return done ? settled(o, homes, place) : { order: o };
  });
  if (!o || !done) return;
  sendRefundsSoon(o);
  if (homes > 1) await notifyTogether(o);
  else await notifyOrder(o, "new");
  alertOwner(o, "new"); // now it can be packed
}
const alone = (id: string) => settle(id, 1, 1);

/** Safe to run twice at once, and again after stopping half-way. */
async function closeTogether(code: string) {
  let g = await change(code, (g) => ({ ...g, closedAt: g.closedAt ?? Date.now() }));
  if (!g.final) {
    const live = (await liveOrders(g)).map((o) => o.id);
    g = await change(code, (g) => ({ ...g, final: g.final ?? live }));
  }
  const final = g.final!;
  for (const [i, id] of final.entries()) await settle(id, final.length, i + 1);
  await changeOpen((list) => Object.fromEntries(Object.entries(list).filter(([c]) => c !== code)));
}

/** Closes every shared order whose time is over. Never throws: the page that called it must still open. */
export async function closeDue() {
  try {
    const now = Date.now();
    const list = (await getStore().getDoc<OpenList>(OPEN)) ?? {};
    for (const [code, x] of Object.entries(list)) if (x.closesAt <= now) await closeTogether(code);
  } catch (e) {
    console.error("[together] could not close a shared order, trying again on the next visit", e);
  }
}

/**
 * Before the store or a rider works on an order: closes its shared order if the time is over, and
 * refuses while neighbours can still join. storeId: an owner's own shop; other shops' orders are left to the caller.
 */
export async function release(id: string, { storeId, mayWait = false }: { storeId?: string; mayWait?: boolean } = {}) {
  const o = await getStore().findOrder(id);
  if (!o?.together || o.together.homes !== undefined || o.cancelledAt || (storeId && storeIdOf(o) !== storeId)) return;
  const now = Date.now();
  const g = await load(o.together.code);
  if (g && isOpen(g, now) && waitsForNeighbours(o, now)) {
    if (mayWait) return;
    throw new ApiError(409, "waits_for_neighbours", `Neighbours can still join this order until ${clockIST(g.closesAt)}. Pack it after that.`);
  }
  if (g) await closeTogether(g.code);
  await alone(id); // does nothing when closing has settled it
}

// ---------- One rider trip ----------

/** The other orders of the same trip that still have to be delivered, in a fixed order, this one included. */
export async function tripMates(o: OrderRecord): Promise<OrderRecord[]> {
  if (!sharesDelivery(o)) return [o];
  const g = await load(o.together!.code);
  const mates = g ? (await liveOrders(g)).filter((x) => statusOf(x) !== "delivered") : [];
  return mates.some((x) => x.id === o.id) ? mates : [o];
}

/** Rupees of one trip's pay that go on the i-th of n orders; all together exactly the pay of one trip. */
export const payShare = (pay: number, n: number, i: number) => Math.floor(pay / n) + (i < pay % n ? 1 : 0);

/**
 * The rider made the whole trip even if one home cancelled or didn't open. Once nothing of the trip
 * is left to deliver, the last delivered order gets whatever is missing to the full trip pay.
 */
export async function settleTrip(o: OrderRecord) {
  const d = o.dispatch;
  if (!d?.tripPay || !sharesDelivery(o)) return;
  const g = await load(o.together!.code);
  if (!g?.final) return;
  const all = (await Promise.all(g.final.map((id) => getStore().findOrder(id)))).filter((x): x is OrderRecord => x?.dispatch?.riderId === d.riderId && !x.dispatch.failed);
  if (all.some((x) => !["delivered", "cancelled"].includes(statusOf(x)))) return;
  const done = all.filter((x) => statusOf(x) === "delivered").sort((a, b) => (a.fulfilment?.deliveredAt ?? 0) - (b.fulfilment?.deliveredAt ?? 0));
  const last = done.pop();
  if (!last) return;
  const pay = d.tripPay - done.reduce((n, x) => n + x.dispatch!.payout, 0);
  if (pay > last.dispatch!.payout) await getStore().changeOrder(last.id, null, (x) => ({ order: x.dispatch ? { ...x, dispatch: { ...x.dispatch, payout: Math.max(x.dispatch.payout, pay) } } : x }));
}
