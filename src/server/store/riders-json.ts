// Delivery riders in the JSON file store.
import type { RiderRecord, RidersStore } from "./rider-types";
import { isOpen, statusOf, type OrderRecord } from "./types";

export type RidersData = { riders?: RiderRecord[] };
type Data = RidersData & { orders: OrderRecord[] };

const copy = <T>(x: T): T => structuredClone(x);
const deliveredAt = (o: OrderRecord) => o.fulfilment?.deliveredAt ?? 0;

export function ridersJson(load: () => Data, write: <T>(fn: (d: Data) => T) => T): RidersStore {
  return {
    async riders() {
      return copy(load().riders ?? []).sort((a, b) => a.id.localeCompare(b.id));
    },
    async rider(id) {
      return copy(load().riders?.find((r) => r.id === id) ?? null);
    },
    async addRider(r) {
      return write((d) => {
        d.riders ??= [];
        if (d.riders.some((x) => x.id === r.id)) return false;
        d.riders.push(copy(r));
        return true;
      });
    },
    async changeRider(id, fn) {
      return write((d) => {
        const i = d.riders?.findIndex((r) => r.id === id) ?? -1;
        if (i < 0) return null;
        const next = fn(copy(d.riders![i]));
        d.riders![i] = next;
        return copy(next);
      });
    },
    async riderOrders(riderId, { state, since = 0, limit, offset = 0 }) {
      const mine = load().orders.filter((o) => o.dispatch?.riderId === riderId);
      const list =
        state === "open"
          ? mine.filter((o) => isOpen(statusOf(o)))
          : mine.filter((o) => statusOf(o) === "delivered" && deliveredAt(o) >= since).sort((a, b) => deliveredAt(b) - deliveredAt(a));
      return copy(list.slice(offset, offset + limit));
    },
    async riderTrips(riderId) {
      return load()
        .orders.filter((o) => o.dispatch?.riderId === riderId && statusOf(o) === "delivered")
        .map((o) => ({ at: deliveredAt(o), pay: o.dispatch!.payout, tip: o.tip ?? 0, km: o.dispatch!.km }))
        .sort((a, b) => a.at - b.at);
    },
    async riderCash(riderId) {
      return load().orders.reduce((n, o) => n + (o.dispatch?.riderId === riderId && o.dispatch.collected?.method === "cash" ? o.dispatch.collected.amount : 0), 0);
    },
  };
}
