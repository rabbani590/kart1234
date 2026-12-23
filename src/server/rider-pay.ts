// What riders earn and what the store has paid them: trip pay, tips, incentives, months and
// payment records. Everything is worked out from the delivered orders, so nothing can drift.
// The app only records payments; the store gives the money itself (cash, UPI or bank).
import { logChange } from "./changes";
import { getStore, newId } from "./db";
import { ApiError, int, str } from "./http";
import { payoutOf } from "./partners";
import { BASE_KM, BASE_PAY, PER_KM_PAY } from "./rider-orders";
import { riderProfile } from "./riders";
import type { RiderPayment, RiderRecord, RiderTrip } from "./store/rider-types";

const IST = 5.5 * 3600_000;
const DAY = 86400_000;

// ---------- Incentives ----------

const PERIODS = ["day", "week", "month"] as const;
type Period = (typeof PERIODS)[number];

/** "Finish 10 trips in a day, get ₹50." Never edited: a change is a new target and an end to the old one,
 * so money already earned stays the same. */
type Incentive = { id: string; per: Period; trips: number; amount: number; from: number; until?: number; by: string };

const DOC = "rider-incentives";
/** A target removed this soon after adding it was a typing mistake: it pays nobody. */
const MISTAKE_MS = 10 * 60_000;

const allIncentives = async () => (await getStore().getDoc<Incentive[]>(DOC)) ?? [];
const running = (rules: Incentive[]) =>
  rules.filter((r) => !r.until).sort((a, b) => PERIODS.indexOf(a.per) - PERIODS.indexOf(b.per) || a.trips - b.trips);
const publicIncentive = ({ id, per, trips, amount, from }: Incentive) => ({ id, per, trips, amount, from });

export const listIncentives = async () => running(await allIncentives()).map(publicIncentive);

const incentiveChange = (r: Incentive, from: number | null, to: number | null) => ({
  kind: "setting" as const,
  what: `Rider incentive: ${r.trips} trips in a ${r.per}`,
  ref: r.id,
  fields: [{ field: "amount", from, to }],
});

export async function addIncentive(body: Record<string, unknown>, by: string) {
  const per = body.per as Period;
  if (!PERIODS.includes(per)) throw new ApiError(400, "bad_field", "per must be day, week or month.");
  const rule: Incentive = { id: newId("inc"), per, trips: int(body.trips, "trips", 1, 2000), amount: int(body.amount, "amount", 1, 20_000), from: Date.now(), by };
  const added = await getStore().updateDoc<Incentive[], ReturnType<typeof publicIncentive>>(DOC, (rules) => {
    if (running(rules ?? []).some((r) => r.per === per && r.trips === rule.trips)) {
      throw new ApiError(409, "exists", `There is already an incentive for ${rule.trips} trips in a ${per}. Remove it first.`);
    }
    return { value: [...(rules ?? []), rule], result: publicIncentive(rule) };
  });
  await logChange(incentiveChange(rule, null, rule.amount));
  return added;
}

export async function removeIncentive(id: string) {
  const now = Date.now();
  const removed = await getStore().updateDoc<Incentive[], Incentive>(DOC, (rules) => {
    const rule = rules?.find((r) => r.id === id && !r.until);
    if (!rule) throw new ApiError(404, "not_found", "Incentive not found.");
    const others = rules!.filter((r) => r.id !== id);
    return { value: now - rule.from < MISTAKE_MS ? others : [...others, { ...rule, until: now }], result: rule };
  });
  await logChange(incentiveChange(removed, removed.amount, null));
}

/** Start of the day, week (Monday) and month in India that `at` falls in. */
function startsOf(at: number): Record<Period, number> {
  const d = new Date(at + IST);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - IST;
  return { day, week: day - ((d.getUTCDay() + 6) % 7) * DAY, month: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - IST };
}
const dateOf = (at: number) => new Date(at + IST).toISOString().slice(0, 10);
const monthOf = (at: number) => dateOf(at).slice(0, 7);

function groupBy<T, K>(list: T[], key: (x: T) => K) {
  const groups = new Map<K, T[]>();
  for (const x of list) {
    const k = key(x);
    const g = groups.get(k);
    if (g) g.push(x);
    else groups.set(k, [x]);
  }
  return groups;
}

type Bonus = { at: number; per: Period; trips: number; amount: number };

/**
 * Incentives earned, each at the moment the last trip was delivered. A target counts every trip
 * of the day, week or month it was added in. In one period only the highest target reached pays:
 * passing ₹50 and then ₹100 gives ₹50 and later ₹50 more.
 */
function bonusesOf(trips: RiderTrip[], rules: Incentive[]): Bonus[] {
  const out: Bonus[] = [];
  for (const per of PERIODS) {
    const mine = rules.filter((r) => r.per === per).map((r) => ({ ...r, first: startsOf(r.from)[per] }));
    if (!mine.length) continue;
    for (const [start, group] of groupBy(trips, (t) => startsOf(t.at)[per])) {
      const hit = mine
        .filter((r) => start >= r.first && group.length >= r.trips)
        .map((r) => ({ r, at: Math.max(group[r.trips - 1].at, r.from) }))
        .filter(({ r, at }) => !r.until || at < r.until)
        .sort((a, b) => a.at - b.at || a.r.amount - b.r.amount);
      let best = 0;
      for (const { r, at } of hit) {
        if (r.amount <= best) continue;
        out.push({ at, per, trips: r.trips, amount: r.amount - best });
        best = r.amount;
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

// ---------- Earnings ----------

function sum(trips: RiderTrip[], bonuses: Bonus[]) {
  const add = (list: number[]) => list.reduce((n, x) => n + x, 0);
  const pay = add(trips.map((t) => t.pay));
  const tips = add(trips.map((t) => t.tip));
  const bonus = add(bonuses.map((b) => b.amount));
  return { deliveries: trips.length, pay, tips, bonus, km: Math.round(add(trips.map((t) => t.km)) * 10) / 10, total: pay + tips + bonus };
}

const valid = (r: RiderRecord) => (r.payments ?? []).filter((p) => !p.cancelled);
const paidTo = (r: RiderRecord) => valid(r).reduce((n, p) => n + p.amount, 0);

/** One rider's trips and incentives since the first day. */
async function book(riderId: string, rules?: Incentive[]) {
  const [trips, all] = await Promise.all([getStore().riderTrips(riderId), rules ?? allIncentives()]);
  const bonuses = bonusesOf(trips, all);
  const between = (from: number, to = Infinity) => {
    const inside = (x: { at: number }) => x.at >= from && x.at < to;
    return sum(trips.filter(inside), bonuses.filter(inside));
  };
  /** Totals for each day or month that had something, newest first. */
  const totals = (key: (at: number) => string, keep = "") => {
    const t = groupBy(trips, (x) => key(x.at));
    const b = groupBy(bonuses, (x) => key(x.at));
    const keys = [...new Set([...t.keys(), ...b.keys()])].filter((k) => k.startsWith(keep)).sort().reverse();
    return keys.map((k) => ({ key: k, ...sum(t.get(k) ?? [], b.get(k) ?? []) }));
  };
  return { trips, bonuses, rules: all, between, totals, earned: between(0).total };
}
type Book = Awaited<ReturnType<typeof book>>;

const months = (b: Book) => b.totals(monthOf).map(({ key, ...t }) => ({ month: key, ...t }));

function recent(b: Book) {
  const today = startsOf(Date.now()).day;
  const days = Array.from({ length: 7 }, (_, i) => {
    const from = today - i * DAY;
    return { date: dateOf(from), ...b.between(from, from + DAY) };
  });
  return { today: days[0], week: b.between(today - 6 * DAY), days };
}

/** The rider's money page: today, the last 7 days (India time), months, targets, what the store
 * still owes, and the store cash the rider holds. */
export async function earnings(r: RiderRecord) {
  const [b, { cashInHand }] = await Promise.all([book(r.id), riderProfile(r)]);
  const now = startsOf(Date.now());
  const paid = paidTo(r);
  return {
    ...recent(b),
    month: { month: monthOf(Date.now()), ...b.between(now.month) },
    months: months(b),
    incentives: running(b.rules).map((x) => ({ ...publicIncentive(x), done: b.trips.filter((t) => t.at >= now[x.per]).length })),
    paid,
    due: b.earned - paid,
    cashInHand,
    rates: { base: BASE_PAY, baseKm: BASE_KM, perKm: PER_KM_PAY },
  };
}

/** One month ("2026-12") day by day, with the incentives earned in it. */
function monthDetail(b: Book, month: string) {
  if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month)) throw new ApiError(400, "bad_field", "month must look like 2026-12.");
  const inMonth = (x: { at: number }) => monthOf(x.at) === month;
  return {
    month,
    ...sum(b.trips.filter(inMonth), b.bonuses.filter(inMonth)),
    days: b.totals(dateOf, month).map(({ key, ...t }) => ({ date: key, ...t })),
    incentives: b.bonuses.filter(inMonth).reverse(),
  };
}
export const earningsMonth = async (r: RiderRecord, month: string) => monthDetail(await book(r.id), month);

// ---------- Payments to riders ----------

const METHODS: RiderPayment["method"][] = ["cash", "upi", "bank"];

/** What the rider sees: payments received, newest first. */
export const paymentsTo = (r: RiderRecord) => valid(r).map(({ id, at, amount, method, note }) => ({ id, at, amount, method, note: note ?? "" }));

async function findRider(id: string) {
  const r = await getStore().rider(id);
  if (!r) throw new ApiError(404, "not_found", "Rider not found.");
  return r;
}

/** The admin's pay page for one rider. */
export async function riderPay(id: string, month?: string | null) {
  const r = await findRider(id);
  const [b, payTo] = await Promise.all([book(id), payoutOf("rider", r.applicationId)]);
  const paid = paidTo(r);
  return {
    rider: { id: r.id, name: r.name, phone: r.phone, active: r.active },
    payTo, // UPI or bank details from registering; null for riders the admin added
    earned: b.earned,
    paid,
    due: b.earned - paid,
    months: months(b),
    month: monthDetail(b, month || monthOf(Date.now())),
    payments: (r.payments ?? []).map((p) => ({ ...p, note: p.note ?? "", cancelled: p.cancelled ?? null })),
  };
}

export async function recordPayment(id: string, body: Record<string, unknown>, by: string) {
  const amount = int(body.amount, "amount", 1, 1_000_000);
  const method = body.method as RiderPayment["method"];
  if (!METHODS.includes(method)) throw new ApiError(400, "bad_field", "method must be cash, upi or bank.");
  const note = str(body.note, "note", { max: 100, required: false });
  await findRider(id);
  const { earned } = await book(id);
  // Checked and saved in one step, so pressing twice can't record more than the rider is owed.
  await getStore().changeRider(id, (r) => {
    const due = earned - paidTo(r);
    if (amount > due) throw new ApiError(409, "too_much", due > 0 ? `The store owes this rider only ₹${due}.` : "The store owes this rider nothing now.", { due });
    return { ...r, payments: [{ id: newId("pay"), at: Date.now(), amount, method, ...(note ? { note } : {}), by }, ...(r.payments ?? [])] };
  });
  return riderPay(id);
}

/** Takes back a payment recorded by mistake. The admin still sees it, crossed out. */
export async function cancelPayment(id: string, paymentId: string, by: string) {
  const r = await getStore().changeRider(id, (r) => {
    if (!valid(r).some((p) => p.id === paymentId)) throw new ApiError(404, "not_found", "Payment not found.");
    return { ...r, payments: r.payments!.map((p) => (p.id === paymentId ? { ...p, cancelled: { at: Date.now(), by } } : p)) };
  });
  if (!r) throw new ApiError(404, "not_found", "Rider not found.");
  return riderPay(id);
}

/** Incentives all these riders earned in one month ("2026-12"). */
export async function incentivesIn(month: string, riders: RiderRecord[]) {
  const rules = await allIncentives();
  if (!rules.length) return 0;
  const books = await Promise.all(riders.map((r) => book(r.id, rules)));
  return books.reduce((n, b) => n + monthDetail(b, month).bonus, 0);
}

/** For lists of riders: recent pay, this month, and what the store owes. */
export async function paySummaries(riders: RiderRecord[]) {
  const rules = await allIncentives();
  return new Map(
    await Promise.all(
      riders.map(async (r) => {
        const b = await book(r.id, rules);
        const { today, week } = recent(b);
        return [r.id, { today, week, month: b.between(startsOf(Date.now()).month), due: b.earned - paidTo(r) }] as const;
      }),
    ),
  );
}
