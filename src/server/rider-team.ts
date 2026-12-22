// Riders as the store sees them, for the admin page and the store owner app: who is
// online, what they carry, their pay and the store cash they hold.
import { getStore } from "./db";
import { storeIdOf } from "./store/types";
import { paySummaries } from "./rider-pay";
import { listRiders } from "./riders";

/** storeId: only riders delivering for that shop (the admin leaves it out and sees all). */
export async function ridersWithPay(storeId?: string) {
  const [all, records] = await Promise.all([listRiders(), getStore().riders()]);
  const riders = storeId ? all.filter((r) => storeIdOf(r) === storeId) : all;
  const pay = await paySummaries(records.filter((r) => riders.some((x) => x.id === r.id)));
  return riders.map((r) => ({ ...r, ...pay.get(r.id)! }));
}
