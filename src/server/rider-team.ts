// Riders as the store sees them, for the admin page and the store owner app: who is
// online, what they carry, their pay and the store cash they hold.
import { getStore } from "./db";
import { earnings } from "./rider-orders";
import { listRiders } from "./riders";

export async function ridersWithPay() {
  const [riders, records] = await Promise.all([listRiders(), getStore().riders()]);
  const byId = new Map(records.map((r) => [r.id, r]));
  return Promise.all(
    riders.map(async (r) => {
      const { today, week } = await earnings(byId.get(r.id)!);
      return { ...r, today, week };
    }),
  );
}
