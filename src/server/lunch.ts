// Office group lunch (types and limits in src/lib/lunch.ts). Everyone's picks wait in one document,
// "lunch:CODE"; nothing is ordered or taken off the shelf until the starter places the order, which
// then is a normal order of theirs with everybody's name on their dishes.
// "lunch-recent" lists the latest ones, so each person finds theirs again without the link.
import { COD_LIMIT } from "@/lib/checkout/payments";
import { areaForAddress } from "@/lib/data/serviceability";
import { LUNCH_ITEMS, LUNCH_MINUTES, LUNCH_PEOPLE, shareLunch, type Lunch, type LunchLine } from "@/lib/lunch";
import { baseId, shopOfItems } from "@/lib/shops";
import { SITE_URL } from "@/lib/site";
import { checkNotBlocked } from "./blocked";
import { areaById } from "./catalog";
import { getStore, type OrderRecord, type UserRecord } from "./db";
import { ApiError, str } from "./http";
import { notifyLunch } from "./notify";
import { parseItems, placeOrder, quote } from "./orders";
import { productLookup } from "./shop-items";
import { shopForOrder, shopHours } from "./shops";
import { allStores } from "./stores";
import { isDeleted, statusOf } from "./store/types";
import { cleanCode, freshCode } from "./together";

type Items = Record<number, number>;
type Pick = { userId: string; items: Items; at: number };
type LunchDoc = {
  code: string;
  by: string; // user id of the starter
  shopId: string;
  areaId: string;
  startedAt: number;
  closesAt: number;
  endedAt?: number; // called off
  placing?: number; // the order is being placed since then
  orderId?: string;
  picks: Pick[];
};
type Recent = Record<string, { until: number; people: string[] }>; // the starter first

const RECENT = "lunch-recent";
const KEEP_MS = 6 * 3600_000; // after closing: time to order, eat and settle up
const PLACING_MS = 60_000;
const KEY = (code: string) => `lunch:${code}`;

const notFound = () => new ApiError(404, "lunch_not_found", "This lunch was not found. Ask for the link again.");
const starterOnly = () => new ApiError(403, "forbidden", "Only the person who started this lunch can do that.");
const over = (g: LunchDoc) => !!g.endedAt || !!g.orderId;

const change = (code: string, fn: (g: LunchDoc) => LunchDoc) =>
  getStore().updateDoc<LunchDoc, LunchDoc>(KEY(code), (cur) => {
    if (!cur) throw notFound();
    const value = fn(cur);
    return { value, result: value };
  });
const changeRecent = (fn: (list: Recent) => Recent) =>
  getStore().updateDoc<Recent, void>(RECENT, (cur) => ({ value: fn(Object.fromEntries(Object.entries(cur ?? {}).filter(([, x]) => x.until > Date.now()))), result: undefined }));

async function find(v: unknown) {
  const g = await getStore().getDoc<LunchDoc>(KEY(cleanCode(v)));
  if (!g) throw notFound();
  return g;
}

/** Everyone's dishes as one cart. */
function together(picks: Pick[]) {
  const all: Items = {};
  for (const p of picks) for (const [id, qty] of Object.entries(p.items)) all[Number(id)] = (all[Number(id)] ?? 0) + qty;
  return all;
}
const units = (items: Items) => {
  const n: Items = {};
  for (const [id, qty] of Object.entries(items)) n[baseId(Number(id))] = (n[baseId(Number(id))] ?? 0) + qty; // half and full come off the same shelf
  return n;
};

/** Picks can change until it closes, and never while the order is being placed. */
function checkOpen(g: LunchDoc, now: number) {
  if (g.endedAt) throw new ApiError(409, "lunch_cancelled", "This lunch was called off.");
  if (g.orderId || (g.placing && now - g.placing < PLACING_MS)) throw new ApiError(409, "lunch_ordered", "The lunch has been ordered already, so dishes can't be changed.");
  if (now >= g.closesAt) throw new ApiError(409, "lunch_closed", "The time to choose is over. Ask the person who started it for more time.");
}

const areaOf = (user: UserRecord, addressId: unknown, fallback: string) => {
  const a = user.addresses.find((x) => x.id === addressId);
  return (a && areaForAddress(a.pincode, [a.line1, a.area, a.landmark, a.city].filter(Boolean).join(", "), fallback)?.id) || fallback;
};

async function view(g: LunchDoc, user: UserRecord | null, addressId?: unknown): Promise<Lunch> {
  const store = getStore();
  const mine = !!user && g.by === user.id;
  const all = together(g.picks);
  const ids = Object.keys(all).map(Number);
  const [starter, shops, order, lookup, stock, names] = await Promise.all([
    store.findUser(g.by),
    allStores(),
    g.orderId ? store.findOrder(g.orderId) : null,
    productLookup(ids, g.shopId),
    store.stock(Object.keys(units(all)).map(Number), g.shopId),
    Promise.all(g.picks.map((p) => store.findUser(p.userId))),
  ]);
  const wanted = units(all);
  const live = !over(g);
  const line = ([id, qty]: [string, number]): LunchLine => {
    const p = lookup(Number(id));
    const gone = !p || p.optionOff || p.pending || (stock[baseId(p.id)] ?? 0) < wanted[baseId(p.id)];
    return { productId: Number(id), name: p?.name ?? "", unit: p?.unit ?? "", icon: p?.icon ?? "🍽️", price: p?.price ?? 0, qty, ...(live && gone ? { gone: true as const } : {}) };
  };
  const nameOf = (u: UserRecord | null) => (u && !isDeleted(u) && u.name?.trim()) || "";
  const picks = g.picks.flatMap((p, i) => {
    const me = p.userId === user?.id;
    if (!mine && !me) return [];
    const lines = Object.entries(p.items).map(line);
    return [{ id: p.userId, name: nameOf(names[i]), me, lines, subtotal: lines.reduce((n, l) => n + l.price * l.qty, 0) }];
  });

  let bill: Lunch["bill"] = null;
  let problem: string | null = null;
  if (mine && live && g.picks.length) {
    try {
      const q = await quote({ items: await parseItems(all), areaId: areaOf(user, addressId, g.areaId), userId: user.id });
      bill = { subtotal: q.subtotal, delivery: q.delivery, fees: q.fees, total: q.total };
      const area = areaById(q.areaId)?.name ?? "";
      if (!q.store.open) problem = `${q.store.name} is closed right now. Please try again later.`;
      else if (q.store.delivers === false) problem = `${q.store.name} doesn't deliver to ${area}. Pick another address or another shop.`;
      else if (q.store.zonePaused) problem = `Deliveries to ${area} are paused right now. Please try again later.`;
      else if (picks.some((p) => p.lines.some((l) => l.gone))) problem = "Some dishes are sold out. Ask those people to change them, or take them off the lunch.";
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      problem = e.code === "out_of_stock" || e.code === "unknown_product" ? "Some dishes are sold out. Ask those people to change them, or take them off the lunch." : e.message;
    }
  }
  const at = user ? g.picks.findIndex((p) => p.userId === user.id) : -1; // the order names people in the same order
  const shop = shops.find((s) => s.id === g.shopId);
  return {
    code: g.code,
    link: `${SITE_URL}/lunch?code=${g.code}`,
    shop: { id: g.shopId, name: shop?.name ?? "", icon: "🍽️" },
    areaId: g.areaId,
    startedBy: nameOf(starter).split(/\s+/)[0] || null,
    mine,
    closesAt: g.closesAt,
    status: g.endedAt ? "cancelled" : g.orderId ? "ordered" : Date.now() < g.closesAt ? "open" : "closed",
    people: g.picks.length,
    maxPeople: LUNCH_PEOPLE,
    picks,
    myName: (user && nameOf(user)) || null,
    bill,
    problem,
    order: order && (mine || at >= 0) ? { id: mine ? order.id : null, status: statusOf(order), pay: order.lunch?.people[at]?.pay ?? null, total: mine ? order.total : null } : null,
  };
}

/** Starts a lunch at a restaurant. While one of theirs is still on, this gives that one. */
export async function startLunch(user: UserRecord, body: Record<string, unknown>) {
  await checkNotBlocked(user.id);
  const minutes = body.minutes ?? 30;
  if (!LUNCH_MINUTES.includes(minutes as never)) throw new ApiError(400, "bad_field", `minutes must be one of: ${LUNCH_MINUTES.join(", ")}.`);
  const area = areaById(str(body.areaId, "areaId", { max: 60 }));
  if (!area) throw new ApiError(400, "bad_field", "Choose your delivery area first.");
  const now = Date.now();
  const running = (await mineOf(user)).find((g) => g.by === user.id && !over(g));
  if (running) return view(running, user);
  const shop = await shopForOrder(str(body.shopId, "shopId", { max: 20 }).toUpperCase());
  if (shop.kind !== "restaurant") throw new ApiError(400, "restaurants_only", "A group lunch works with restaurants only.");
  if (!shop.areaIds.includes(area.id)) throw new ApiError(409, "shop_not_here", `${shop.name} doesn't deliver to ${area.name}. Pick another address or another shop.`);
  const closesAt = now + (minutes as number) * 60_000;
  const hours = shopHours(shop, now);
  if (!hours.open) throw new ApiError(409, "store_closed", hours.inHours ? `${shop.name} is closed right now. Please try again later.` : `${shop.name} is closed now. It opens at ${hours.opensAt}.`);
  if (!shopHours(shop, closesAt).open) throw new ApiError(409, "lunch_too_late", `${shop.name} closes at ${hours.closesAt}. Choose a shorter time.`);
  const g: LunchDoc = { code: freshCode(), by: user.id, shopId: shop.id, areaId: area.id, startedAt: now, closesAt, picks: [] };
  await getStore().setDoc(KEY(g.code), g);
  await changeRecent((list) => ({ ...list, [g.code]: { until: closesAt + KEEP_MS, people: [user.id] } }));
  return view(g, user);
}

async function mineOf(user: UserRecord) {
  const list = (await getStore().getDoc<Recent>(RECENT)) ?? {};
  const codes = Object.entries(list).filter(([, x]) => x.until > Date.now() && x.people.includes(user.id)).map(([code]) => code);
  const docs = await Promise.all(codes.map((code) => getStore().getDoc<LunchDoc>(KEY(code))));
  return docs.filter((g): g is LunchDoc => !!g).sort((a, b) => b.startedAt - a.startedAt);
}

/** Lunches they started or picked in, newest first. */
export async function myLunches(user: UserRecord) {
  return Promise.all((await mineOf(user)).filter((g) => !g.endedAt).slice(0, 5).map((g) => view(g, user)));
}

/** `addressId`: the starter's saved address, for the right delivery charge. */
export const seeLunch = async (code: unknown, user: UserRecord | null, addressId?: unknown) => view(await find(code), user, addressId);

/** Saves what one person wants, in place of what they picked before. */
export async function pickLunch(code: unknown, user: UserRecord, body: Record<string, unknown>) {
  await checkNotBlocked(user.id);
  const g = await find(code);
  checkOpen(g, Date.now());
  const store = getStore();
  const typed = str(body.name, "name", { max: 60, required: false });
  const name = user.name?.trim() || typed;
  if (!name) throw new ApiError(400, "name_needed", "Type your name, so the restaurant can write it on your box.");

  const items = await parseItems(body.items);
  if (shopOfItems(Object.keys(items).map(Number)) !== g.shopId) throw new ApiError(400, "other_shop", "Pick dishes from the restaurant of this lunch only.");
  if (Object.values(items).reduce((n, q) => n + q, 0) > LUNCH_ITEMS) throw new ApiError(400, "too_many_items", `Each person can pick up to ${LUNCH_ITEMS} items.`);
  const ids = [...new Set([...g.picks.flatMap((p) => Object.keys(p.items)), ...Object.keys(items)].map(Number))];
  const [lookup, stock, q] = await Promise.all([productLookup(ids, g.shopId), store.stock(ids.map(baseId), g.shopId), quote({ items, areaId: g.areaId, userId: user.id })]);
  const onTop = q.total - q.subtotal; // a shop's delivery charge and fees don't depend on the dishes

  await change(g.code, (cur) => {
    checkOpen(cur, Date.now());
    const pick = { userId: user.id, items, at: Date.now() };
    const had = cur.picks.some((p) => p.userId === user.id);
    if (!had && cur.picks.length >= LUNCH_PEOPLE) throw new ApiError(409, "lunch_full", `This lunch is full: ${LUNCH_PEOPLE} people have picked.`);
    const picks = had ? cur.picks.map((p) => (p.userId === user.id ? pick : p)) : [...cur.picks, pick];
    const all = Object.entries(together(picks));
    const shelf = units(together(picks));
    const short = Object.keys(items).map(Number).find((id) => (stock[baseId(id)] ?? 0) < shelf[baseId(id)]);
    if (short !== undefined) throw new ApiError(409, "out_of_stock", `Not enough of ${lookup(short)?.name ?? "this dish"} is left. Please pick another dish.`);
    if (all.some(([, n]) => n > 20) || all.length > 60) throw new ApiError(409, "lunch_too_big", "This lunch is too big for one order. Please pick another dish or order on your own.");
    const subtotal = all.reduce((n, [id, qty]) => n + (lookup(Number(id))?.price ?? 0) * qty, 0);
    if (subtotal + onTop > COD_LIMIT) throw new ApiError(409, "lunch_too_big", `One lunch can cost up to ₹${COD_LIMIT}. Pick something smaller or order on your own.`);
    return { ...cur, picks };
  });
  const me = user.name?.trim() ? user : await store.updateUser(user.id, { name });
  await changeRecent((list) => {
    const x = list[g.code] ?? { until: g.closesAt + KEEP_MS, people: [g.by] };
    return { ...list, [g.code]: { ...x, people: [...new Set([...x.people, user.id])] } };
  });
  return view(await find(g.code), me);
}

/** Takes a person's dishes off: their own, or anyone's by the starter (who can do it after closing too). */
export async function dropPick(code: unknown, user: UserRecord, userId?: string | null) {
  const who = userId || user.id;
  const g = await find(code);
  if (who !== user.id && g.by !== user.id) throw starterOnly();
  return view(await change(g.code, (cur) => {
    checkOpen(g.by === user.id ? { ...cur, closesAt: Infinity } : cur, Date.now());
    return { ...cur, picks: cur.picks.filter((p) => p.userId !== who) };
  }), user);
}

/** 15 more minutes from now or from the closing time, or calling it off. For the starter. */
export async function changeLunch(code: unknown, user: UserRecord, what: "more-time" | "cancel") {
  const g = await find(code);
  if (g.by !== user.id) throw starterOnly();
  const now = Date.now();
  const closesAt = Math.max(now, g.closesAt) + 15 * 60_000;
  if (what === "more-time") {
    const shop = await shopForOrder(g.shopId);
    if (!shopHours(shop, closesAt).open) throw new ApiError(409, "lunch_too_late", `${shop.name} closes at ${shopHours(shop, now).closesAt}. Choose a shorter time.`);
    if (closesAt - g.startedAt > 4 * 3600_000) throw new ApiError(409, "lunch_too_late", "This lunch has been open for long enough. Please order now.");
  }
  const next = await change(g.code, (cur) => {
    checkOpen({ ...cur, closesAt: Infinity }, now);
    return what === "cancel" ? { ...cur, endedAt: now } : { ...cur, closesAt };
  });
  if (what === "more-time") await changeRecent((list) => (list[g.code] ? { ...list, [g.code]: { ...list[g.code], until: closesAt + KEEP_MS } } : list));
  return view(next, user);
}

/** The starter orders everybody's dishes: one order in their name, paid at the door. */
export async function orderLunch(code: unknown, user: UserRecord, body: Record<string, unknown>) {
  const g = await find(code);
  if (g.by !== user.id) throw starterOnly();
  const now = Date.now();
  const store = getStore();
  // An earlier try may have placed it and lost its answer: never a second order for the same lunch.
  const placed = async () => (await store.listOrders(user.id, 20)).find((o) => o.lunch?.code === g.code);
  const earlier = g.orderId ? null : await placed();
  if (earlier) return view(await change(g.code, (cur) => ({ ...cur, orderId: cur.orderId ?? earlier.id })), user);

  const held = await change(g.code, (cur) => {
    checkOpen({ ...cur, closesAt: Infinity }, now);
    if (!cur.picks.length) throw new ApiError(400, "empty_cart", "Nobody has picked a dish yet.");
    return { ...cur, placing: now };
  });
  try {
    const all = together(held.picks);
    const [lookup, people] = await Promise.all([productLookup(Object.keys(all).map(Number), g.shopId), Promise.all(held.picks.map((p) => store.findUser(p.userId)))]);
    const order = await placeOrder(user, {
      items: all,
      addressId: str(body.addressId, "addressId", { max: 60 }),
      areaId: g.areaId,
      note: body.note,
      expectedTotal: body.expectedTotal,
      payment: { kind: "cod" },
    }, undefined, undefined, (bill) => ({
      code: g.code,
      people: shareLunch(held.picks.map((p, i) => {
        const items = Object.entries(p.items).map(([id, qty]) => ({ productId: Number(id), name: lookup(Number(id))?.name ?? "", unit: lookup(Number(id))?.unit ?? "", qty }));
        const subtotal = items.reduce((n, x) => n + (bill.items.find((b) => b.productId === x.productId)?.price ?? 0) * x.qty, 0);
        return { name: people[i]?.name?.trim() || `Person ${i + 1}`, items, subtotal };
      }), bill.total).map(({ name, items, pay }) => ({ name, items, pay })),
    }));
    const done = await change(g.code, (cur) => {
      const next = { ...cur, orderId: order.id };
      delete next.placing;
      return next;
    });
    const by = user.name?.trim().split(/\s+/)[0] ?? "";
    await Promise.all(held.picks.map((p, i) => (p.userId === user.id ? null : notifyLunch(p.userId, order as unknown as OrderRecord, by, order.lunch!.people[i].pay))));
    return view(done, user);
  } catch (e) {
    // Refused (closed, sold out, price changed): open again. If it did get placed, the check above finds it.
    await change(g.code, (cur) => {
      const next = { ...cur };
      delete next.placing;
      return next;
    });
    throw e;
  }
}
