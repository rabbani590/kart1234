// Order with neighbours: people in one delivery area each place and pay for their own order,
// the orders close together, share one delivery charge and go in one rider trip.
// Rules shared by the website and the server (src/server/together.ts).
import { DELIVERY_FEE } from "@/lib/pricing";

export const MAX_HOMES = 5;
export const MIN_ITEMS = 50; // rupees of items each home must order
export const OPEN_MINUTES = [30, 60, 120] as const;

/** Rupees each home pays for delivery. Rounded up, so together they always cover the whole charge. */
export const sharedDelivery = (homes: number) => Math.ceil(DELIVERY_FEE / Math.max(1, homes));

/** Kept on each order. `homes` is filled in when the shared order closes; 1 means nobody shared it. */
export type OrderTogether = {
  code: string;
  closesAt: number; // once closed: when it did
  homes?: number;
  place?: number; // 1 is the first home that ordered
  back?: number; // rupees taken off the delivery charge when it closed
  free?: true; // a coupon already paid the delivery charge
};

/** The store must not pack it yet: neighbours can still join. */
export const waitsForNeighbours = (o: { together?: OrderTogether; cancelledAt?: number }, now: number) =>
  !!o.together && !o.cancelledAt && o.together.homes === undefined && now < o.together.closesAt;

/** After closing, one home leaving would leave the others' delivery unpaid. */
export const sharesDelivery = (o: { together?: OrderTogether }) => (o.together?.homes ?? 1) > 1;

/** From when the store can work on an order: waiting for neighbours is not the store being slow. */
export const packFrom = (o: { placedAt: number; together?: OrderTogether }) => (o.together ? Math.max(o.placedAt, o.together.closesAt) : o.placedAt);

/** For the store's screens (English there). Empty for an order that went alone. */
export function togetherNote(o: { together?: OrderTogether; cancelledAt?: number }, now: number) {
  if (waitsForNeighbours(o, now)) return `👥 Neighbours can join until ${clockIST(o.together!.closesAt)}. Pack it after that.`;
  return sharesDelivery(o) ? `👥 ${o.together!.homes} homes, one rider trip · ${o.together!.code}` : "";
}

/** What anyone with the link may see. No names of the homes, and nobody's items or bills. */
export type TogetherGroup = {
  code: string;
  link: string;
  areaId: string;
  areaName: string;
  startedBy: string | null; // first name
  mine: boolean; // started by the person asking
  myOrderId: string | null;
  closesAt: number;
  open: boolean;
  homes: number;
  maxHomes: number;
  minItems: number;
  deliveryFee: number;
  deliveryNow: number; // each home's delivery charge if it closed now
  deliveryNext: number; // and with one more home
};

/** "6:30 PM", India time. */
export const clockIST = (at: number) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).toUpperCase();
