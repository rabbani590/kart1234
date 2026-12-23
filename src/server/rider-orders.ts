// A delivery from the rider's side: accept, reach the store, pick up, reach the customer,
// deliver with the customer's code (and take the cash), or bring the bag back.
import { distanceKm } from "@/lib/api";
import type { ServiceArea } from "@/lib/types";
import { minutesAway } from "@/lib/live-map";
import { sharesDelivery } from "@/lib/together";
import { serviceAreas } from "@/lib/data/serviceability";
import { areaById } from "./catalog";
import { sameText } from "./crypto";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { notifyOrder } from "./notify";
import { advanced, isCod, toApiOrder } from "./orders";
import { notifyRider } from "./rider-notify";
import { riderCard } from "./riders";
import { closeDue, payShare, release, settleTrip, tripMates } from "./together";
import type { Dispatch, RiderRecord } from "./store/rider-types";
import { isOpen, MAIN_STORE, statusOf, storeIdOf } from "./store/types";

// Trips start at the store in Vuyyuru town. Distances are one way.
// Pay per trip (Basha, 22 Dec 2026): ₹25 covers the first 5 km, then ₹6 for each km after that.
const STORE = { name: "Pakkinti Basket store", address: "Main Road, near Bus Stand, Vuyyuru", lat: 16.3655, lng: 80.8425 };
export const BASE_PAY = 25;
export const BASE_KM = 5;
export const PER_KM_PAY = 6; // for each km beyond BASE_KM
/** Where to collect: the local shop, or the Pakkinti Basket store. */
const pickupOf = (o: OrderRecord) => (o.shop ? { name: o.shop.name, address: o.shop.address, lat: o.shop.lat, lng: o.shop.lng, phone: o.shop.phone } : STORE);
/** Riders never get an order the customer collects. They deliver their own store's orders, and local shops' orders in the areas that store serves. */
export const deliversFor = (r: RiderRecord, o: OrderRecord) => !o.pickup && (storeIdOf(r) === storeIdOf(o) || (!!o.shop && storeIdOf(r) === (o.fleet ?? MAIN_STORE)));
const tripPay = (km: number) => Math.round(BASE_PAY + PER_KM_PAY * Math.max(0, km - BASE_KM));
const MAX_AT_ONCE = 3; // orders one rider can carry
const MAX_WRONG_CODES = 5;
const LOCATION_FRESH_MS = 5 * 60_000;

const WAITING = ["accepted", "picking", "packed"]; // store statuses in which riders see an order

function trip(area: ServiceArea | null, from: { lat: number; lng: number }) {
  // Roads are longer than a straight line; never less than a short town hop.
  const km = area ? Math.max(1.2, Math.round(distanceKm(from.lat, from.lng, area.lat, area.lng) * 1.3 * 10) / 10) : 1.2;
  return { km, payout: tripPay(km) };
}
const tripOf = (o: OrderRecord) => trip(areaById(o.areaId ?? ""), pickupOf(o));
/** On offer: neighbours' orders are one trip with one trip's pay, shown in parts on its orders. */
function offerOf(o: OrderRecord) {
  const t = tripOf(o);
  const { homes = 1, place = 1 } = o.together ?? {};
  return homes > 1 ? { km: t.km, payout: payShare(t.payout, homes, place - 1) } : t;
}

export type RiderStage = "offer" | "accepted" | "at_store" | "picked" | "arrived" | "delivered" | "failed" | "cancelled";

function stageOf(o: OrderRecord): RiderStage {
  const d = o.dispatch;
  const s = statusOf(o);
  if (s === "cancelled" || s === "delivered") return s;
  if (!d) return "offer";
  if (d.failed) return "failed";
  if (d.arrivedAt) return "arrived";
  if (d.pickedAt) return "picked";
  return d.reachedStoreAt ? "at_store" : "accepted";
}

// Cash orders pay less when items were missing at packing (order.packRefund).
const toCollect = (o: OrderRecord) => (isCod(o) && !o.paid ? o.total - (o.packRefund ?? 0) : 0);

/** Where the bag goes: the house the customer marked, else only the middle of the village. */
function dropOf(o: OrderRecord) {
  if (o.spot) return { ...o.spot, exact: true };
  const area = areaById(o.areaId ?? "");
  return area ? { lat: area.lat, lng: area.lng, exact: false } : null;
}
const pickupSpot = (o: OrderRecord) => {
  const { name, lat, lng } = pickupOf(o);
  return { name, lat, lng };
};
const freshSpot = (r: RiderRecord) => (r.location && Date.now() - r.location.at < LOCATION_FRESH_MS ? r.location : null);

const nearestArea = (at: { lat: number; lng: number }) => {
  const km = (a: ServiceArea) => distanceKm(at.lat, at.lng, a.lat, a.lng);
  return serviceAreas.reduce((best, a) => (km(a) < km(best) ? a : best));
};

/** Enough to decide on an offer. No name, phone or street address. */
function summary(o: OrderRecord) {
  const area = areaById(o.areaId ?? "");
  return {
    id: o.id,
    stage: stageOf(o),
    storeStatus: statusOf(o),
    placedAt: o.placedAt,
    area: area ? { id: area.id, name: area.name, lat: area.lat, lng: area.lng } : null,
    ...(o.dispatch ? { km: o.dispatch.km, payout: o.dispatch.payout } : offerOf(o)),
    ...(sharesDelivery(o) ? { together: { homes: o.together!.homes!, place: o.together!.place ?? 1, tripPay: o.dispatch?.tripPay ?? tripOf(o).payout } } : {}),
    tip: o.tip ?? 0,
    from: { ...pickupOf(o), area: o.shop ? nearestArea(o.shop).name : "Vuyyuru" },
    itemCount: o.lines.reduce((n, l) => n + l.qty, 0),
    collect: toCollect(o),
    daily: !!o.repeat, // a repeating delivery: milk every morning, a daily tiffin
    slot: o.slot ?? null, // a rider must not take a tomorrow order for one to deliver now
  };
}

/** Everything the rider needs once the order is theirs. */
async function full(o: OrderRecord) {
  const d = o.dispatch!;
  const base = {
    ...summary(o),
    payment: o.payment,
    acceptedAt: d.acceptedAt,
    reachedStoreAt: d.reachedStoreAt ?? null,
    pickedAt: d.pickedAt ?? null,
    arrivedAt: d.arrivedAt ?? null,
    deliveredAt: statusOf(o) === "delivered" ? (o.fulfilment?.deliveredAt ?? null) : null,
    failed: d.failed ?? null,
    collected: d.collected ?? null,
  };
  if (!isOpen(statusOf(o)) || d.failed) return base; // finished: the customer's details are no longer needed
  const contact = o.forOther ?? o.contact ?? (await getStore().findUser(o.userId));
  return {
    ...base,
    bagReady: ["packed", "out"].includes(statusOf(o)),
    bags: o.fulfilment?.bags ?? null,
    codeNeeded: !!o.deliveryCode,
    store: pickupOf(o),
    customer: { name: contact?.name || "Customer", phone: contact?.phone ?? "" },
    address: o.address,
    note: o.note ?? null,
    drop: dropOf(o),
    mapsUrl: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.spot ? `${o.spot.lat},${o.spot.lng}` : o.address.replace(/^[^·]*·\s*/, ""))}`,
    items: o.lines.map((l) => ({ name: l.name, unit: l.unit, icon: l.icon, qty: l.qty })),
  };
}

const activeOrders = async (riderId: string) => (await getStore().riderOrders(riderId, { state: "open", limit: 50 })).filter((o) => !o.dispatch?.failed);

/** The rider's home screen: orders in hand, and orders waiting for a rider (while online). */
export async function riderHome(r: RiderRecord) {
  await closeDue();
  const active = await activeOrders(r.id);
  const waiting = r.online ? (await getStore().allOrders({ limit: 500, offset: 0, status: "open" })).orders.filter((o) => deliversFor(r, o)) : [];
  return {
    online: r.online,
    active: await Promise.all(active.map(full)),
    available: waiting
      .filter((o) => !o.dispatch && WAITING.includes(statusOf(o)) && !o.passedBy?.includes(r.id))
      .sort((a, b) => a.placedAt - b.placedAt)
      .map(summary),
  };
}

export async function riderOrder(r: RiderRecord, id: string) {
  const o = await getStore().findOrder(id);
  if (!o || o.dispatch?.riderId !== r.id) throw new ApiError(404, "not_found", "This order is not yours.");
  return full(o);
}

/** `part`: this order is the i-th of n that the rider takes in one trip. */
function newDispatch(o: OrderRecord, riderId: string, by: Dispatch["by"], part = { n: 1, i: 0 }): Dispatch {
  const { km, payout } = tripOf(o);
  return { riderId, by, acceptedAt: Date.now(), km, payout: payShare(payout, part.n, part.i), ...(sharesDelivery(o) ? { tripPay: payout } : {}) };
}

export async function acceptOrder(r: RiderRecord, id: string) {
  if (!r.online) throw new ApiError(409, "offline", "Go online to accept orders.");
  const wanted = await getStore().findOrder(id);
  // Neighbours' orders go together: all that no rider has yet, always in the same order, so of two riders the second stops at the first one.
  const mates = wanted && !wanted.dispatch ? (await tripMates(wanted)).filter((x) => !x.dispatch) : [];
  const inHand = (await activeOrders(r.id)).filter((o) => !o.repeat).length; // repeating deliveries come many on one round
  if (inHand && inHand + Math.max(1, mates.length) > MAX_AT_ONCE) {
    throw new ApiError(409, "too_many", mates.length > 1 ? `This trip has ${mates.length} orders. Deliver the ones you have first.` : `You can carry ${MAX_AT_ONCE} orders at a time. Deliver one first.`);
  }
  if (mates.length < 2 || !WAITING.includes(statusOf(wanted!))) return full(await take(r, id));
  let mine: OrderRecord | undefined;
  for (const [i, m] of mates.entries()) {
    try {
      const o = await take(r, m.id, { n: mates.length, i });
      if (m.id === id) mine = o;
    } catch (e) {
      if (i === 0 || m.id === id || !(e instanceof ApiError)) throw e; // else: cancelled in this moment
    }
  }
  return full(mine!);
}

async function take(r: RiderRecord, id: string, part?: { n: number; i: number }) {
  // Checked and taken in one step, so two riders can't both get it.
  const o = await getStore().changeOrder(id, null, (o) => {
    if (o.dispatch?.riderId === r.id && !o.dispatch.failed) return { order: o };
    if (!deliversFor(r, o)) throw new ApiError(404, "not_found", "Order not found.");
    if (o.dispatch) throw new ApiError(409, "taken", "Another rider already took this order.");
    if (!WAITING.includes(statusOf(o)) && !(part && statusOf(o) === "new")) throw new ApiError(409, "not_available", "This order is no longer waiting for a rider.");
    return { order: { ...o, rider: riderCard(r), dispatch: newDispatch(o, r.id, "rider", part) } };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return o;
}

/** Says no to an offer, or gives back an accepted order before picking it up. */
export async function passOrder(r: RiderRecord, id: string) {
  const o = await getStore().findOrder(id);
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  const who = o.dispatch?.riderId;
  const mates = (await tripMates(o)).filter((x) => x.id !== id && x.dispatch?.riderId === who && !x.dispatch?.pickedAt);
  await passOne(r, id);
  for (const m of mates) await passOne(r, m.id); // one trip: all or nothing
}

async function passOne(r: RiderRecord, id: string) {
  const o = await getStore().changeOrder(id, null, (o) => {
    const mine = o.dispatch?.riderId === r.id;
    if (mine && (o.dispatch!.pickedAt || !isOpen(statusOf(o)))) throw new ApiError(409, "already_picked", "You already have the bag, so you can't pass this order.");
    const order: OrderRecord = { ...o, passedBy: [...new Set([...(o.passedBy ?? []), r.id])] };
    if (mine) delete order.dispatch;
    return { order };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
}

/** Changes one of the rider's own open orders. */
async function step(r: RiderRecord, id: string, fn: (o: OrderRecord, d: Dispatch, now: number) => OrderRecord) {
  const now = Date.now();
  const o = await getStore().changeOrder(id, null, (o) => {
    if (o.dispatch?.riderId !== r.id) throw new ApiError(404, "not_found", "This order is not yours.");
    if (!isOpen(statusOf(o))) throw new ApiError(409, "order_closed", `This order is already ${statusOf(o)}.`);
    if (o.dispatch.failed) throw new ApiError(409, "order_closed", "This order went back to the store.");
    return { order: fn(o, o.dispatch, now) };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  return o;
}

export async function reachedStore(r: RiderRecord, id: string) {
  return full(await step(r, id, (o, d, now) => ({ ...o, dispatch: { ...d, reachedStoreAt: d.reachedStoreAt ?? now } })));
}

export async function pickUp(r: RiderRecord, id: string) {
  let wentOut = false;
  const o = await step(r, id, (o, d, now) => {
    const s = statusOf(o);
    if (s !== "packed" && s !== "out") throw new ApiError(409, "not_packed", "The store is still packing this order.");
    wentOut = s === "packed"; // the packer may have marked it out already
    const next = wentOut ? advanced(o, "out", r.id, now) : o;
    return { ...next, dispatch: { ...d, reachedStoreAt: d.reachedStoreAt ?? now, pickedAt: d.pickedAt ?? now } };
  });
  if (wentOut) await notifyOrder(o, "out");
  return full(o);
}

function needBag(d: Dispatch) {
  if (!d.pickedAt) throw new ApiError(409, "not_picked", "Pick up the bag from the store first.");
}

export async function arrived(r: RiderRecord, id: string) {
  return full(
    await step(r, id, (o, d, now) => {
      needBag(d);
      return { ...o, dispatch: { ...d, arrivedAt: d.arrivedAt ?? now } };
    }),
  );
}

export async function deliver(r: RiderRecord, id: string, body: Record<string, unknown>) {
  const code = str(body.code, "code", { max: 4, required: false });
  const noCodeReason = str(body.noCodeReason, "noCodeReason", { max: 200, required: false });
  const method = body.collected;
  if (method !== undefined && method !== "cash" && method !== "upi") throw new ApiError(400, "bad_field", "collected must be cash or upi.");

  let wrong: ApiError | null = null;
  const o = await step(r, id, (o, d, now) => {
    needBag(d);
    const due = toCollect(o);
    if (due && !method) throw new ApiError(409, "collect_payment", `Collect ₹${due} first, then send collected as cash or upi.`, { collect: due });
    if (o.deliveryCode && !noCodeReason) {
      if ((d.wrongCodes ?? 0) >= MAX_WRONG_CODES) throw new ApiError(429, "code_locked", "Too many wrong codes. Send noCodeReason, or ask the store.");
      if (!code) throw new ApiError(400, "code_needed", "Ask the customer for the 4-digit delivery code.");
      if (!sameText(code, o.deliveryCode)) {
        // The count has to be saved, so the error is thrown after the change.
        const n = (d.wrongCodes ?? 0) + 1;
        wrong = new ApiError(400, "wrong_code", "That code is not right. Ask the customer again.", { triesLeft: MAX_WRONG_CODES - n });
        return { ...o, dispatch: { ...d, wrongCodes: n } };
      }
    }
    const done: Dispatch = {
      ...d,
      arrivedAt: d.arrivedAt ?? now,
      ...(o.deliveryCode && noCodeReason ? { noCodeReason } : {}),
      ...(due && method ? { collected: { method, amount: due, at: now } } : {}),
    };
    return advanced({ ...o, dispatch: done }, "delivered", r.id, now);
  });
  if (wrong) throw wrong;
  await notifyOrder(o, "delivered");
  await settleTrip(o);
  return full(o);
}

/** Nobody home, wrong address...: the bag goes back and the admin reassigns or cancels. */
export async function failDelivery(r: RiderRecord, id: string, reason: unknown) {
  const why = str(reason, "reason", { max: 200 });
  const o = await step(r, id, (o, d, now) => {
    needBag(d);
    return { ...o, dispatch: { ...d, failed: { at: now, reason: why } } };
  });
  await settleTrip(o);
  return full(o);
}

export async function history(r: RiderRecord, q: { limit: number; offset: number }) {
  const list = await getStore().riderOrders(r.id, { state: "delivered", ...q });
  return Promise.all(list.map(full));
}

// ---------- Store admin and customer ----------

/** Admin gives the order to a rider, moves it to another one, or (null) puts it back on offer.
 * storeId: a shop owner, who may only use their own shop's orders and riders. */
export async function assignRider(id: string, riderId: unknown, storeId?: string) {
  const rider = riderId === null ? null : await getStore().rider(str(riderId, "riderId", { max: 10 }).toUpperCase());
  if (riderId !== null && !rider?.active) throw new ApiError(400, "bad_rider", "That rider was not found or is turned off.");
  await release(id, { storeId });
  const asked = await getStore().findOrder(id);
  const was = asked?.dispatch?.riderId;
  // Neighbours' orders change riders together, except one that came back to the store.
  const mates = asked && !asked.dispatch?.failed ? (await tripMates(asked)).filter((x) => x.dispatch?.riderId === was && !x.dispatch?.pickedAt && !x.dispatch?.failed && (rider || statusOf(x) !== "out")) : [];
  const others = mates.some((x) => x.id === id) ? mates : [];
  const one = (x: string) => assignOne(x, rider, storeId, others.length > 1 ? { n: others.length, i: others.findIndex((m) => m.id === x) } : undefined);
  const o = await one(id);
  for (const m of others) if (m.id !== id) await one(m.id);
  return toApiOrder(o, Date.now(), true);
}

async function assignOne(id: string, rider: RiderRecord | null, storeId?: string, part?: { n: number; i: number }) {
  let before: string | undefined;
  const o = await getStore().changeOrder(id, null, (o) => {
    if (storeId && storeIdOf(o) !== storeId) throw new ApiError(404, "not_found", "Order not found.");
    if (rider && o.pickup) throw new ApiError(409, "pickup_order", "The customer collects this order from the store, so it needs no rider.");
    if (rider && !deliversFor(rider, o)) throw new ApiError(400, "other_store", `${rider.name} delivers for another store.`);
    const s = statusOf(o);
    if (!isOpen(s)) throw new ApiError(409, "order_closed", `This order is already ${s}.`);
    if (o.dispatch?.pickedAt && !o.dispatch.failed) throw new ApiError(409, "already_picked", "The rider already has the bag.");
    if (!rider && s === "out") throw new ApiError(409, "already_out", "This order already left the store. Pick a rider for it, or cancel it.");
    before = o.dispatch && !o.dispatch.failed ? o.dispatch.riderId : undefined;
    const order: OrderRecord = { ...o };
    delete order.dispatch;
    return { order: rider ? { ...order, rider: riderCard(rider), dispatch: newDispatch(o, rider.id, "admin", part) } : order };
  });
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  if (rider && rider.id !== before) notifyRider(rider.id, "assigned", o.id);
  return o;
}

/** Live rider for the customer's tracking map. The location shows only while the bag is on its way. */
export async function trackRider(user: UserRecord, id: string) {
  const o = await getStore().getOrder(user.id, id);
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  const stage = stageOf(o);
  const places = { pickup: pickupSpot(o), drop: dropOf(o) };
  const r = o.dispatch ? await getStore().rider(o.dispatch.riderId) : null;
  if (!r) return { assigned: false, stage: null, rider: null, location: null, ...places, etaMinutes: null };
  const location = stage === "picked" || stage === "arrived" ? freshSpot(r) : null;
  const etaMinutes = location && places.drop && stage === "picked" ? minutesAway(location, places.drop) : null;
  return { assigned: true, stage, rider: riderCard(r), location, ...places, etaMinutes };
}

/** The admin's map: every order a rider has right now, and where that rider is. */
export async function activeDeliveries() {
  const [{ orders }, riders] = await Promise.all([getStore().allOrders({ limit: 500, offset: 0, status: "open" }), getStore().riders()]);
  const byId = new Map(riders.map((r) => [r.id, r]));
  return orders.flatMap((o) => {
    const r = o.dispatch && !o.dispatch.failed ? byId.get(o.dispatch.riderId) : undefined;
    if (!r) return [];
    return [{
      id: o.id,
      stage: stageOf(o),
      since: o.dispatch!.pickedAt ?? o.dispatch!.acceptedAt,
      area: areaById(o.areaId ?? "")?.name ?? "",
      address: o.address,
      rider: { id: r.id, name: r.name, phone: r.phone },
      location: freshSpot(r),
      pickup: pickupSpot(o),
      drop: dropOf(o),
    }];
  });
}
