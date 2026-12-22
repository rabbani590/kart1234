// Ratings and comments. Only a customer whose order was delivered can give them, for what they
// got: each product, the shop and the rider. Nothing here is ever made up: no ratings, no stars.
import { lineOf, notSent } from "@/lib/packer";
import { baseId, plainUnit } from "@/lib/shops";
import { ApiError, int, str } from "./http";
import { getStore, newId, type OrderRecord, type UserRecord } from "./db";
import { statusOf, storeIdOf } from "./store/types";
import type { ReviewCount, ReviewKind, ReviewQuery, ReviewRecord } from "./store/reviews-types";
import { REVIEW_KINDS } from "./store/reviews-types";
import { MAIN_STORE_NAME, storeById } from "./stores";

const MAX_TEXT = 500;

export type Rating = { rating: number; ratingCount: number };

function average(counts: ReviewCount[]): Rating {
  const ratingCount = counts.reduce((n, c) => n + c.count, 0);
  const sum = counts.reduce((n, c) => n + c.count * c.stars, 0);
  return { rating: ratingCount ? Math.round((sum / ratingCount) * 10) / 10 : 0, ratingCount };
}

// ---------- Averages for product lists and shops ----------

type Totals = { at: number; byKey: Map<string, Rating> };
const g = globalThis as unknown as { __kartRatings?: Totals };
const CACHE_MS = 30_000;

async function totals(): Promise<Totals> {
  if (g.__kartRatings && Date.now() - g.__kartRatings.at < CACHE_MS) return g.__kartRatings;
  const groups = new Map<string, ReviewCount[]>();
  for (const c of await getStore().reviewCounts()) {
    const key = `${c.kind}/${c.target}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }
  g.__kartRatings = { at: Date.now(), byKey: new Map([...groups].map(([k, list]) => [k, average(list)])) };
  return g.__kartRatings;
}

/** Looks up the customers' average for something, or undefined while nobody has rated it. */
export async function ratingsOf(kind: ReviewKind) {
  const { byKey } = await totals();
  return (target: string | number) => byKey.get(`${kind}/${target}`);
}

/** Average by product id, for the website's product cards. */
export async function productRatings(): Promise<Record<string, [rating: number, count: number]>> {
  const { byKey } = await totals();
  return Object.fromEntries([...byKey].flatMap(([k, r]) => (k.startsWith("product/") ? [[k.slice(8), [r.rating, r.ratingCount]]] : [])));
}

// ---------- The customer's own ratings for an order ----------

/** What of this order can be rated: what really arrived, who sold it and who brought it. */
function rateable(o: OrderRecord) {
  const came = o.lines.filter((l) => {
    const packed = lineOf(o.fulfilment, l.productId);
    return l.qty - notSent(packed) - (packed.sub && packed.sub.status !== "rejected" ? packed.sub.qty : 0) > 0;
  });
  // A dish ordered in two sizes or with add-ons is rated once, as the dish itself.
  const products = came
    .map((l) => ({ productId: baseId(l.productId), name: l.name, icon: l.icon, unit: plainUnit(l) }))
    .filter((l, i, all) => all.findIndex((x) => x.productId === l.productId) === i);
  const storeId = storeIdOf(o);
  return {
    products,
    store: { id: storeId, name: o.shop?.name ?? "Pakkinti Basket" },
    rider: o.dispatch && !o.dispatch.failed ? { id: o.dispatch.riderId, name: o.rider.name } : null,
  };
}

async function deliveredOrder(user: UserRecord, orderId: string) {
  const o = await getStore().getOrder(user.id, orderId);
  if (!o) throw new ApiError(404, "not_found", "Order not found.");
  if (statusOf(o) !== "delivered") throw new ApiError(409, "not_delivered", "You can rate an order once it is delivered.");
  return o;
}

async function viewOf(o: OrderRecord) {
  const what = rateable(o);
  const { reviews: mine } = await getStore().reviews({ userId: o.userId, limit: 10_000, offset: 0 });
  const given = (kind: ReviewKind, target: string, per = "") => {
    const r = mine.find((x) => x.kind === kind && x.target === target && x.per === per);
    return { stars: r?.stars ?? null, text: r?.text ?? "" };
  };
  const products = what.products.map((l) => ({ productId: l.productId, name: l.name, icon: l.icon, unit: l.unit, ...given("product", String(l.productId)) }));
  const store = { ...what.store, ...given("store", what.store.id) };
  const rider = what.rider && { name: what.rider.name, ...given("rider", what.rider.id, o.id) };
  return { orderId: o.id, rated: !!store.stars || !!rider?.stars || products.some((p) => p.stars), products, store, rider };
}

/** For order lists: review "open" on a delivered order still to be rated, "done" on a rated one, left out on the others. */
export async function reviewStates(userId: string) {
  const { reviews } = await getStore().reviews({ userId, limit: 10_000, offset: 0 });
  const given = new Set(reviews.map((r) => `${r.kind}/${r.target}/${r.per}`));
  return (o: OrderRecord): { review?: "open" | "done" } => {
    if (statusOf(o) !== "delivered") return {};
    const { products, store, rider } = rateable(o);
    const rated = given.has(`store/${store.id}/`) || (!!rider && given.has(`rider/${rider.id}/${o.id}`)) || products.some((l) => given.has(`product/${l.productId}/`));
    return { review: rated ? "done" : "open" };
  };
}

export async function orderReview(user: UserRecord, orderId: string) {
  return viewOf(await deliveredOrder(user, orderId));
}

const nameOf = (u: UserRecord, o: OrderRecord) => (u.name || o.contact?.name || "").trim().split(/\s+/)[0].slice(0, 30);

/** Saves the ratings sent; what is left out stays as it was. */
export async function saveOrderReview(user: UserRecord, orderId: string, body: Record<string, unknown>) {
  const o = await deliveredOrder(user, orderId);
  const what = rateable(o);
  const now = Date.now();
  const list: ReviewRecord[] = [];
  const add = (kind: ReviewKind, target: string, label: string, raw: unknown) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const text = str(r.text, "text", { max: MAX_TEXT, required: false });
    const name = nameOf(user, o);
    list.push({
      id: newId("rev"),
      userId: user.id,
      kind,
      target,
      per: kind === "rider" ? o.id : "",
      orderId: o.id,
      storeId: what.store.id,
      stars: int(r.stars, "stars", 1, 5),
      ...(text ? { text } : {}),
      ...(name ? { name } : {}),
      label,
      hidden: false,
      at: now,
    });
  };
  if (body.products !== undefined) {
    if (!Array.isArray(body.products) || body.products.length > 60) throw new ApiError(400, "bad_field", "products must be a list of { productId, stars, text? }.");
    for (const p of body.products as Record<string, unknown>[]) {
      const line = what.products.find((l) => l.productId === baseId(Number(p?.productId)));
      if (!line) throw new ApiError(400, "bad_field", "That item did not come with this order.");
      add("product", String(line.productId), `${line.name} (${line.unit})`, p);
    }
  }
  if (body.store) add("store", what.store.id, o.shop?.name ?? (await storeById(what.store.id))?.name ?? MAIN_STORE_NAME, body.store);
  if (body.rider) {
    if (!what.rider) throw new ApiError(400, "bad_field", "This order had no rider to rate.");
    add("rider", what.rider.id, what.rider.name, body.rider);
  }
  if (!list.length) throw new ApiError(400, "missing_field", "Give at least one rating.");
  await getStore().saveReviews(list);
  g.__kartRatings = undefined;
  if (body.rider) {
    // The rider's average travels with the rider, onto the card customers see.
    const id = what.rider!.id;
    const { rating, ratingCount } = average(await getStore().reviewCounts({ kind: "rider", target: id }));
    await getStore().changeRider(id, (r) => ({ ...r, stars: { rating, ratingCount } }));
  }
  return viewOf(o);
}

// ---------- What other customers see ----------

export async function publicReviews(kind: "product" | "store", target: string, q: { limit: number; offset: number }) {
  const store = getStore();
  const [counts, { reviews, total }] = await Promise.all([store.reviewCounts({ kind, target }), store.reviews({ kind, target, shown: true, ...q })]);
  return {
    ...average(counts),
    stars: Object.fromEntries([5, 4, 3, 2, 1].map((n) => [n, counts.find((c) => c.stars === n)?.count ?? 0])) as Record<string, number>,
    // First name only, and no order number: enough to read, not enough to find the person.
    reviews: reviews.map((r) => ({ id: r.id, name: r.name ?? null, stars: r.stars, text: r.text!, at: r.at })),
    total,
  };
}

// ---------- Store team ----------

export async function storeReviews(q: { kind?: string | null; maxStars?: number; storeId?: string; userId?: string; limit: number; offset: number }) {
  if (q.kind && !REVIEW_KINDS.includes(q.kind as ReviewKind)) throw new ApiError(400, "bad_field", `kind must be one of: ${REVIEW_KINDS.join(", ")}.`);
  const find: ReviewQuery = { ...q, kind: (q.kind as ReviewKind) || undefined };
  const { reviews, total } = await getStore().reviews(find);
  return { reviews: reviews.map(({ per: _per, ...r }) => (void _per, r)), total };
}

/** Hides or shows a comment. The stars always count, so a bad rating can't be made to go away. */
export async function hideReview(id: string, hidden: unknown) {
  if (typeof hidden !== "boolean") throw new ApiError(400, "bad_field", "hidden must be true or false.");
  const r = await getStore().hideReview(id, hidden);
  if (!r) throw new ApiError(404, "not_found", "Rating not found.");
  return r;
}
