// Coupons the store makes on the admin page (/admin/coupons), kept in the "coupons" document.
// The live site starts with none; a test copy starts with the samples.
import { couponError, SAMPLE_COUPONS, type Coupon } from "@/lib/checkout/coupons";
import type { CartTotals } from "@/lib/pricing";
import { diff, logChange } from "./changes";
import { getStore } from "./db";
import { ApiError, int, str } from "./http";

const KEY = "coupons";
const MAX_COUPONS = 100;

export type SavedCoupon = Coupon & {
  active: boolean;
  from?: string; // first day, YYYY-MM-DD in India
  maxUses?: number; // for all customers together
  createdAt: number;
};
export type CouponState = "on" | "off" | "scheduled" | "ended" | "used-up";

const samples = (): SavedCoupon[] => SAMPLE_COUPONS.map((c) => ({ ...c, active: true, createdAt: 0 }));
const load = async () => (await getStore().getDoc<SavedCoupon[]>(KEY)) ?? samples();
const change = <R>(fn: (list: SavedCoupon[]) => { value: SavedCoupon[]; result: R }) => getStore().updateDoc<SavedCoupon[], R>(KEY, (cur) => fn(cur ?? samples()));

/** Codes in use, which gyms may not reuse. */
export const couponCodes = async () => (await load()).map((c) => c.code);

const today = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);

function stateOf(c: SavedCoupon, uses: number): CouponState {
  if (!c.active) return "off";
  if (c.until && today() > c.until) return "ended";
  if (c.maxUses && uses >= c.maxUses) return "used-up";
  return c.from && today() < c.from ? "scheduled" : "on";
}

/** What customers and apps get to know about a coupon. */
const forShop = ({ code, title, description, minOrder, kind, value, maxDiscount, until, firstOrder }: SavedCoupon): Coupon => ({
  code,
  title,
  description,
  minOrder,
  kind,
  value,
  ...(maxDiscount ? { maxDiscount } : {}),
  ...(until ? { until } : {}),
  ...(firstOrder ? { firstOrder } : {}),
});

/** Coupons this customer has used. Each works once; a cancelled order gives its coupon back. */
async function history(userId: string) {
  const kept = (await getStore().listOrders(userId, 100_000)).filter((o) => !o.cancelledAt);
  return { used: new Set(kept.flatMap((o) => o.coupon ?? [])), ordered: kept.length > 0 };
}

/** The coupons that work now. For a logged-in customer the ones they have used have used: true. */
export async function shopCoupons(userId?: string): Promise<(Coupon & { used?: true })[]> {
  const list = await load();
  if (!list.length) return [];
  const [uses, mine] = await Promise.all([getStore().couponUses(), userId ? history(userId) : null]);
  return list
    .filter((c) => stateOf(c, uses[c.code]?.uses ?? 0) === "on")
    .filter((c) => !(c.firstOrder && mine?.ordered && !mine.used.has(c.code)))
    .map((c) => (mine?.used.has(c.code) ? { ...forShop(c), used: true as const } : forShop(c)));
}

export const couponUsed = (code: string) => new ApiError(409, "coupon_used", `You have already used ${code}. Each coupon works once per customer.`);

/**
 * The coupon behind a code if this customer can use it on this cart, or an error saying why not.
 * Two orders at the same moment can take a coupon one use past maxUses; the once-per-customer
 * rule is checked again while the order is saved.
 */
export async function couponFor(code: string, totals: CartTotals, userId?: string): Promise<Coupon> {
  const c = (await load()).find((x) => x.code === code.trim().toUpperCase());
  if (!c) {
    const { gymCodes } = await import("./gyms");
    if ((await gymCodes()).includes(code.trim().toUpperCase())) throw new ApiError(400, "bad_coupon", "This is a gym code. Enter it once on the Gym page and your group price comes by itself.");
    throw new ApiError(400, "bad_coupon", "That coupon code doesn't exist.");
  }
  const [uses, mine] = await Promise.all([getStore().couponUses(), userId ? history(userId) : null]);
  if (mine?.used.has(c.code)) throw couponUsed(c.code);
  const refuse = (why: string) => new ApiError(400, "coupon_not_valid", why);
  const state = stateOf(c, uses[c.code]?.uses ?? 0);
  if (state === "scheduled") throw refuse(`${c.code} doesn't work yet. Please try later.`);
  if (state !== "on") throw refuse(`${c.code} has ended.`);
  if (c.firstOrder && mine?.ordered) throw refuse(`${c.code} is only for a first order.`);
  const err = couponError(c, totals);
  if (err) throw refuse(err);
  return forShop(c);
}

// ---------- Admin ----------

const withUse = (c: SavedCoupon, uses: Record<string, { uses: number; discount: number }>) => {
  const u = uses[c.code] ?? { uses: 0, discount: 0 };
  return { ...c, uses: u.uses, given: u.discount, state: stateOf(c, u.uses) };
};

export async function adminCoupons() {
  const [list, uses] = await Promise.all([load(), getStore().couponUses()]);
  return list.map((c) => withUse(c, uses)).sort((a, b) => b.createdAt - a.createdAt);
}

function day(v: unknown, field: string) {
  if (v === undefined || v === null || v === "") return undefined;
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || !Number.isFinite(Date.parse(v))) throw new ApiError(400, "bad_field", `${field} must be a day, YYYY-MM-DD.`);
  return v;
}
function flag(v: unknown, field: string, fallback: boolean) {
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new ApiError(400, "bad_field", `${field} must be true or false.`);
  return v;
}
const optional = (v: unknown, field: string, max: number) => (v === undefined || v === null || v === "" || v === 0 ? undefined : int(v, field, 1, max));

const LOGGED = ["title", "description", "from", "until", "maxUses", "active"] as const;
const logCoupon = (before: SavedCoupon | null, after: SavedCoupon | null) => {
  const code = (after ?? before)!.code;
  return logChange({ kind: "promotion", what: `Coupon ${code}`, ref: code, fields: diff(before, after, LOGGED) });
};

/** The words come from the rules, so a coupon can never promise something it doesn't do. */
function words(c: Pick<Coupon, "kind" | "value" | "maxDiscount" | "minOrder" | "firstOrder">) {
  const title =
    c.kind === "free-delivery" ? "Free delivery" : c.kind === "flat" ? `₹${c.value} off` : `${c.value}% off, up to ₹${c.maxDiscount}`;
  const min = c.minOrder ? `On orders of ₹${c.minOrder} or more` : "On any order";
  return { title, description: c.firstOrder ? `${min}, first order only` : min };
}

function parse(code: string, body: Record<string, unknown>, createdAt: number): SavedCoupon {
  const kind = body.kind as Coupon["kind"];
  if (!["flat", "percent", "free-delivery"].includes(kind)) throw new ApiError(400, "bad_field", "kind must be one of: flat, percent, free-delivery.");
  const value = kind === "flat" ? int(body.value, "value", 1, 5000) : kind === "percent" ? int(body.value, "value", 1, 90) : 0;
  const maxDiscount = kind === "percent" ? int(body.maxDiscount, "maxDiscount", 1, 5000) : undefined;
  const minOrder = int(body.minOrder, "minOrder", 0, 100_000, 0);
  if (kind === "flat" && minOrder <= value) throw new ApiError(400, "bad_field", `The smallest order must be more than the discount (₹${value}), or customers get their items free.`);
  const from = day(body.from, "from");
  const until = day(body.until, "until");
  if (from && until && from > until) throw new ApiError(400, "bad_field", "The last day can't be before the first day.");
  const maxUses = optional(body.maxUses, "maxUses", 1_000_000);
  const firstOrder = flag(body.firstOrder, "firstOrder", false);
  const rules = { kind, value, minOrder, ...(maxDiscount ? { maxDiscount } : {}), ...(firstOrder ? { firstOrder } : {}) };
  return {
    code,
    ...words(rules),
    ...rules,
    ...(from ? { from } : {}),
    ...(until ? { until } : {}),
    ...(maxUses ? { maxUses } : {}),
    active: flag(body.active, "active", true),
    createdAt,
  };
}

export async function addCoupon(body: Record<string, unknown>) {
  const code = str(body.code, "code", { max: 15 }).toUpperCase();
  if (!/^[A-Z0-9]{3,15}$/.test(code)) throw new ApiError(400, "bad_field", "The code must be 3 to 15 letters and numbers, without spaces.");
  const { gymCodes } = await import("./gyms");
  if ((await gymCodes()).includes(code)) throw new ApiError(409, "exists", `${code} is already the code of a gym.`);
  const c = parse(code, body, Date.now());
  await change((list) => {
    if (list.some((x) => x.code === code)) throw new ApiError(409, "exists", `There already is a coupon ${code}.`);
    if (list.length >= MAX_COUPONS) throw new ApiError(409, "too_many", `You can keep up to ${MAX_COUPONS} coupons. Delete an old one first.`);
    return { value: [...list, c], result: undefined };
  });
  await logCoupon(null, c);
  return withUse(c, await getStore().couponUses());
}

const notFound = () => new ApiError(404, "not_found", "Coupon not found.");

/** Fields left out stay as they are; null clears a date or limit. */
export async function editCoupon(code: string, body: Record<string, unknown>) {
  const { old, next: c } = await change((list) => {
    const old = list.find((x) => x.code === code);
    if (!old) throw notFound();
    const next = Object.keys(body).every((k) => k === "active") ? { ...old, active: flag(body.active, "active", old.active) } : parse(code, { ...old, ...body }, old.createdAt);
    return { value: list.map((x) => (x === old ? next : x)), result: { old, next } };
  });
  await logCoupon(old, c);
  return withUse(c, await getStore().couponUses());
}

export async function deleteCoupon(code: string) {
  const gone = await change((list) => {
    const old = list.find((x) => x.code === code);
    if (!old) throw notFound();
    return { value: list.filter((x) => x !== old), result: old };
  });
  await logCoupon(gone, null);
}
