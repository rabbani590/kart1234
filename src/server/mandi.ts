// This morning's wholesale vegetable rates, typed by the store admin. Kept for two weeks as the "mandi" document.
import { istDate, MANDI_GROUPS } from "@/lib/data/mandi";
import { getStore } from "./db";
import { ApiError } from "./http";

export type MandiDays = Record<string, Record<string, number>>; // YYYY-MM-DD (India) -> product group -> ₹ per kg

const KEEP_DAYS = 14;

/** Today's and yesterday's rates. */
export async function mandiRates(now = Date.now()) {
  const all = (await getStore().getDoc<MandiDays>("mandi")) ?? {};
  const [day, before] = [istDate(now), istDate(now, -1)];
  return { day, days: { [day]: all[day] ?? {}, [before]: all[before] ?? {} } as MandiDays };
}

/** Saves some of today's rates; null clears one. */
export async function saveMandiRates(body: Record<string, unknown>, now = Date.now()) {
  const rates = body.rates;
  if (!rates || typeof rates !== "object" || Array.isArray(rates)) throw new ApiError(400, "bad_field", "rates must be an object of product group to rupees per kg.");
  for (const [group, rate] of Object.entries(rates)) {
    if (!MANDI_GROUPS.includes(group)) throw new ApiError(400, "bad_field", `Unknown vegetable: ${group.slice(0, 60)}.`);
    if (rate !== null && (typeof rate !== "number" || !Number.isInteger(rate) || rate < 1 || rate > 10_000)) throw new ApiError(400, "bad_field", "Each rate must be rupees per kg from 1 to 10000, or null.");
  }
  const day = istDate(now);
  await getStore().updateDoc<MandiDays, void>("mandi", (all) => {
    const today = { ...(all?.[day] ?? {}) };
    for (const [group, rate] of Object.entries(rates as Record<string, number | null>)) {
      if (rate === null) delete today[group];
      else today[group] = rate;
    }
    const newest = Object.entries({ ...all, [day]: today }).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, KEEP_DAYS);
    return { value: Object.fromEntries(newest), result: undefined };
  });
  return mandiRates(now);
}
