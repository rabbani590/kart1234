// Delivery rider helpers: mock rider accounts, trip distance and pay, and where a
// delivery stands from the rider's side. Used by the rider app (/rider).
import { distanceKm } from "@/lib/api";
import { serviceAreas } from "@/lib/data/serviceability";
import type { Order, Rider } from "@/lib/orders";

export type RiderAccount = Rider & { id: string; pin: string };

// Mock rider logins until real accounts exist. Every PIN is 1234.
export const RIDER_ACCOUNTS: RiderAccount[] = [
  { id: "RD01", pin: "1234", name: "Ravi Kumar", phone: "+91 98480 12345", rating: 4.8, vehicle: "AP 16 BK 4521" },
  { id: "RD02", pin: "1234", name: "Suresh Babu", phone: "+91 99490 67890", rating: 4.9, vehicle: "AP 16 CD 7782" },
  { id: "RD03", pin: "1234", name: "Naveen Reddy", phone: "+91 90000 24680", rating: 4.7, vehicle: "AP 16 EF 1093" },
];

export const toRider = ({ name, phone, rating, vehicle }: RiderAccount): Rider => ({ name, phone, rating, vehicle });

// The dark store every trip starts from (Vuyyuru town).
export const STORE = { name: "Kart dark store", address: "Main Road, near Bus Stand, Vuyyuru", lat: 16.3655, lng: 80.8425 };

// Pay per trip: a base fare plus a rate per km (one way), like most delivery apps.
export const BASE_PAY = 25;
export const PER_KM_PAY = 6;

export function tripKm(areaId?: string): number {
  const a = serviceAreas.find((x) => x.id === areaId) ?? serviceAreas[0];
  // Roads are longer than a straight line; never less than a short town hop.
  return Math.max(1.2, Math.round(distanceKm(STORE.lat, STORE.lng, a.lat, a.lng) * 1.3 * 10) / 10);
}

export const payoutFor = (km: number) => Math.round(BASE_PAY + PER_KM_PAY * km);

export const newOtp = () => String(1000 + Math.floor(Math.random() * 9000));

export type RiderStage = "assigned" | "accepted" | "at-store" | "picked" | "arrived" | "delivered" | "cancelled";

export function riderStage(o: Order): RiderStage {
  const d = o.dispatch;
  const f = o.fulfilment;
  if (o.cancelledAt) return "cancelled";
  if (f?.deliveredAt) return "delivered";
  if (d?.arrivedAt) return "arrived";
  if (f?.handedAt) return "picked";
  if (d?.reachedStoreAt) return "at-store";
  if (d?.acceptedAt) return "accepted";
  return "assigned";
}

export const isBagReady = (o: Order, now: number) => !!o.fulfilment?.packedAt && o.fulfilment.packedAt <= now;

export const isCashOrder = (o: Order) => /on delivery/i.test(o.payment);

export const mapsLink = (address: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address.replace(/^[^·]*·\s*/, ""))}`;

// Rider's money for a set of delivered trips.
export function earningsOf(trips: Order[]) {
  let pay = 0;
  let tips = 0;
  let km = 0;
  let cash = 0;
  for (const o of trips) {
    pay += o.dispatch?.payout ?? 0;
    tips += o.tip ?? 0;
    km += o.dispatch?.distanceKm ?? 0;
    cash += o.dispatch?.cashCollected ?? 0;
  }
  return { pay, tips, km: Math.round(km * 10) / 10, cash, total: pay + tips, count: trips.length };
}
