export type Stage = "offer" | "accepted" | "at_store" | "picked" | "arrived" | "delivered" | "failed" | "cancelled";
export type Offer = {
  id: string;
  stage: Stage;
  storeStatus: string;
  placedAt: number;
  area: { id: string; name: string } | null;
  km: number;
  payout: number;
  tip: number;
  itemCount: number;
  collect: number;
};
export type RiderOrder = Offer & {
  payment: string;
  deliveredAt: number | null;
  failed: { at: number; reason: string } | null;
  collected: { method: "cash" | "upi"; amount: number } | null;
  // Only while the order is in the rider's hands:
  bagReady?: boolean;
  bags?: number | null;
  codeNeeded?: boolean;
  store?: { name: string; address: string; lat: number; lng: number };
  customer?: { name: string; phone: string };
  address?: string;
  mapsUrl?: string;
  items?: { name: string; unit: string; icon: string; qty: number }[];
};
export type Home = { online: boolean; active: RiderOrder[]; available: Offer[] };
type Pay = { deliveries: number; pay: number; tips: number; km: number; total: number };
export type Earnings = { today: Pay; week: Pay; days: (Pay & { date: string })[]; cashInHand: number; rates: { base: number; baseKm: number; perKm: number } };
export type Profile = { id: string; name: string; phone: string; vehicle: string; cashInHand: number };
