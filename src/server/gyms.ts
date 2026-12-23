// Gym partners: a local gym gives its members a code, and members get a group price on Pakkinti
// Basket's own products. Basha pays for it, so it is off until the admin sets the amount
// (/admin/gyms). On an order it stands where a coupon would, with the gym's code, and an order
// has one or the other. The gym never learns who its members on the app are or what they buy.
import type { Coupon } from "@/lib/checkout/coupons";
import { diff, logChange } from "./changes";
import { couponCodes } from "./coupons";
import { getStore, newId, type UserRecord } from "./db";
import { ApiError, int, str } from "./http";
import { guardLogin } from "./login-guard";

export type GroupPrice = { on: boolean; percent: number; maxDiscount: number; minOrder: number };
type Gym = { id: string; name: string; code: string; active: boolean; createdAt: number };
type GymsDoc = { price: GroupPrice; gyms: Gym[] };
type Members = Record<string, { gymId: string; at: number }>; // by user id

const DOC = "gyms";
const MEMBERS = "gym_members";
const MAX_GYMS = 50;
const OFF: GymsDoc = { price: { on: false, percent: 0, maxDiscount: 0, minOrder: 0 }, gyms: [] };
const PRICE_FIELDS = ["on", "percent", "maxDiscount", "minOrder"] as const;

const load = async (): Promise<GymsDoc> => ({ ...OFF, ...(await getStore().getDoc<GymsDoc>(DOC)) });
const members = async () => (await getStore().getDoc<Members>(MEMBERS)) ?? {};
const change = <R>(fn: (d: GymsDoc) => { value: GymsDoc; result: R }) => getStore().updateDoc<GymsDoc, R>(DOC, (cur) => fn({ ...OFF, ...cur }));

/** Codes of gyms, which coupons may not reuse. */
export const gymCodes = async () => (await load()).gyms.map((g) => g.code);

const asCoupon = (g: Gym, p: GroupPrice): Coupon => ({
  code: g.code,
  title: `${p.percent}% off, up to ₹${p.maxDiscount}`,
  description: p.minOrder ? `On orders of ₹${p.minOrder} or more` : "On any order",
  kind: "percent",
  value: p.percent,
  maxDiscount: p.maxDiscount,
  minOrder: p.minOrder,
});

async function gymOf(userId: string, d: GymsDoc) {
  const m = (await members())[userId];
  return m && d.gyms.find((g) => g.id === m.gymId);
}

/** The group price this customer gets now, or null. */
export async function groupPriceFor(userId?: string): Promise<Coupon | null> {
  if (!userId) return null;
  const d = await load();
  if (!d.price.on) return null;
  const g = await gymOf(userId, d);
  return g?.active ? asCoupon(g, d.price) : null;
}

/** `price` is null while the offer is off or the customer's gym has stopped. */
export async function myGym(user: UserRecord) {
  const d = await load();
  const g = await gymOf(user.id, d);
  return { on: d.price.on && d.gyms.some((x) => x.active), gym: g ? { name: g.name, active: g.active } : null, price: d.price.on && g?.active ? asCoupon(g, d.price) : null };
}

export async function joinGym(req: Request, user: UserRecord, body: Record<string, unknown>) {
  const code = str(body.code, "code", { max: 20 }).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const d = await load();
  if (!d.price.on) throw new ApiError(409, "gym_off", "There is no gym group price right now.");
  const wrong = "That gym code doesn't exist. Check it with your gym.";
  try {
    // Counted like a login, so codes can't be found by trying many.
    const g = await guardLogin(req, "gym", user.id, () => d.gyms.find((x) => x.code === code && x.active) ?? null, wrong, "bad_code");
    await getStore().updateDoc<Members, void>(MEMBERS, (cur) => ({ value: { ...cur, [user.id]: { gymId: g.id, at: Date.now() } }, result: undefined }));
  } catch (e) {
    // 401 would tell the app that the customer is logged out.
    throw e instanceof ApiError && e.code === "bad_code" ? new ApiError(404, "bad_code", wrong) : e;
  }
  return myGym(user);
}

/** Leaving a gym, and deleting the account. */
export const leaveGym = (userId: string) =>
  getStore().updateDoc<Members, void>(MEMBERS, (cur) => ({ value: Object.fromEntries(Object.entries(cur ?? {}).filter(([k]) => k !== userId)), result: undefined }));

// ---------- Admin ----------

export async function adminGyms() {
  const [d, all, uses] = await Promise.all([load(), members(), getStore().couponUses()]);
  const count: Record<string, number> = {};
  for (const m of Object.values(all)) count[m.gymId] = (count[m.gymId] ?? 0) + 1;
  return { price: d.price, gyms: d.gyms.map((g) => ({ ...g, members: count[g.id] ?? 0, orders: uses[g.code]?.uses ?? 0, given: uses[g.code]?.discount ?? 0 })) };
}

const flag = (v: unknown, field: string) => {
  if (typeof v !== "boolean") throw new ApiError(400, "bad_field", `${field} must be true or false.`);
  return v;
};

export async function saveGroupPrice(body: Record<string, unknown>) {
  const { before, after } = await change((d) => {
    const p = { ...d.price };
    if (body.percent !== undefined) p.percent = int(body.percent, "percent", 0, 50);
    if (body.maxDiscount !== undefined) p.maxDiscount = int(body.maxDiscount, "maxDiscount", 0, 1000);
    if (body.minOrder !== undefined) p.minOrder = int(body.minOrder, "minOrder", 0, 10_000);
    if (body.on !== undefined) p.on = flag(body.on, "on");
    if (p.on && (!p.percent || !p.maxDiscount)) throw new ApiError(400, "no_amount", "Set the discount and the most it can take off one order before turning it on.");
    return { value: { ...d, price: p }, result: { before: d.price, after: p } };
  });
  await logChange({ kind: "promotion", what: "Gym group price", fields: diff(before, after, PRICE_FIELDS) });
  return adminGyms();
}

const notFound = () => new ApiError(404, "not_found", "Gym not found.");

export async function addGym(body: Record<string, unknown>) {
  const name = str(body.name, "name", { max: 60 });
  const code = str(body.code, "code", { max: 15 }).toUpperCase();
  if (!/^[A-Z0-9]{4,15}$/.test(code)) throw new ApiError(400, "bad_field", "The code must be 4 to 15 letters and numbers, without spaces.");
  const taken = new ApiError(409, "exists", `The code ${code} is already used. Choose another one.`);
  if ((await couponCodes()).includes(code)) throw taken;
  // A removed gym's code stays on its members' old orders, so it can't come back for another gym.
  if ((await getStore().couponUses())[code]) throw taken;
  const g: Gym = { id: newId("gym"), name, code, active: true, createdAt: Date.now() };
  await change((d) => {
    if (d.gyms.some((x) => x.code === code)) throw taken;
    if (d.gyms.length >= MAX_GYMS) throw new ApiError(409, "too_many", `You can keep up to ${MAX_GYMS} gyms.`);
    return { value: { ...d, gyms: [...d.gyms, g] }, result: undefined };
  });
  await logChange({ kind: "promotion", what: `Gym ${name}`, ref: g.id, fields: diff(null, g, ["name", "code", "active"]) });
  return adminGyms();
}

/** The code can't change: it is printed at the gym and stands on past orders. */
export async function editGym(id: string, body: Record<string, unknown>) {
  const { old, next } = await change((d) => {
    const old = d.gyms.find((g) => g.id === id);
    if (!old) throw notFound();
    const next = { ...old, ...(body.name !== undefined ? { name: str(body.name, "name", { max: 60 }) } : {}), ...(body.active !== undefined ? { active: flag(body.active, "active") } : {}) };
    return { value: { ...d, gyms: d.gyms.map((g) => (g === old ? next : g)) }, result: { old, next } };
  });
  await logChange({ kind: "promotion", what: `Gym ${next.name}`, ref: id, fields: diff(old, next, ["name", "active"]) });
  return adminGyms();
}

export async function removeGym(id: string) {
  const gone = await change((d) => {
    const old = d.gyms.find((g) => g.id === id);
    if (!old) throw notFound();
    return { value: { ...d, gyms: d.gyms.filter((g) => g !== old) }, result: old };
  });
  await getStore().updateDoc<Members, void>(MEMBERS, (cur) => ({ value: Object.fromEntries(Object.entries(cur ?? {}).filter(([, m]) => m.gymId !== id)), result: undefined }));
  await logChange({ kind: "promotion", what: `Gym ${gone.name}`, ref: id, fields: diff(gone, null, ["name", "code"]) });
  return adminGyms();
}
