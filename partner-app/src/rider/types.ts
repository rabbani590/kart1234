import type { Slot } from "../format";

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
  slot?: Slot | null; // the time the customer picked; none = as soon as possible
  together?: { homes: number; place: number; tripPay: number }; // neighbours who share the delivery: one trip, payout is this home's part of tripPay
  from?: { name: string; area: string | null }; // where to collect the bag
};
export type Shop = { name: string; address: string; lat: number; lng: number; phone?: string };
export type RiderOrder = Offer & {
  payment: string;
  deliveredAt: number | null;
  failed: { at: number; reason: string } | null;
  collected: { method: "cash" | "upi"; amount: number } | null;
  // Only while the order is in the rider's hands:
  store?: Shop;
  drop?: { lat: number; lng: number; exact: boolean } | null; // exact false: only the middle of the village
  bagReady?: boolean;
  bags?: number | null;
  codeNeeded?: boolean;
  customer?: { name: string; phone: string };
  address?: string;
  note?: string | null; // "Leave at the gate"
  mapsUrl?: string;
  items?: { name: string; unit: string; icon: string; qty: number }[];
};
export type Home = { online: boolean; active: RiderOrder[]; available: Offer[] };
export type Pay = { deliveries: number; pay: number; tips: number; bonus: number; km: number; total: number };
export type Per = "day" | "week" | "month";
export type Incentive = { id: string; per: Per; trips: number; amount: number; done: number };
export type Earnings = {
  today: Pay;
  week: Pay;
  days: (Pay & { date: string })[];
  month: Pay & { month: string };
  months: (Pay & { month: string })[];
  incentives: Incentive[];
  paid: number;
  due: number; // earned but not paid yet
  cashInHand: number;
  rates: { base: number; baseKm: number; perKm: number };
};
export type Month = Pay & { month: string; days: (Pay & { date: string })[]; incentives: { at: number; per: Per; trips: number; amount: number }[] };
export type Payment = { id: string; at: number; amount: number; method: "cash" | "upi" | "bank"; note: string };
export type Profile = { id: string; name: string; phone: string; vehicle: string; cashInHand: number };
