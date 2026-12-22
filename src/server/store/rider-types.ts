// Delivery riders in the data store (see types.ts).
import type { Device, OrderRecord } from "./types";

export type RiderRecord = {
  id: string; // login ID, such as RD04
  name: string;
  phone: string; // 10 digits, shown to the customer
  vehicle: string;
  rating: number;
  pinHash: string;
  pinVersion: number; // goes up when the PIN changes, which ends old logins
  active: boolean; // false = can't log in
  storeId?: string; // the shop this rider delivers for (the main shop when left out)
  demo?: boolean; // built-in demo login; works only while no admin password is set
  online: boolean; // taking new orders
  location?: { lat: number; lng: number; at: number };
  devices: Omit<Device, "userId" | "offers">[];
  deposits: { id: string; at: number; amount: number; by: string }[]; // cash handed to the store
  applicationId?: string; // the rider registered in the Partner app (partners.ts)
  createdAt: number;
};

/** The delivery of one order. Set when a rider accepts it or the admin assigns one. */
export type Dispatch = {
  riderId: string;
  by: "rider" | "admin";
  acceptedAt: number;
  km: number;
  payout: number; // rupees for this trip, without the tip
  reachedStoreAt?: number;
  pickedAt?: number;
  arrivedAt?: number;
  failed?: { at: number; reason: string }; // couldn't deliver, bag goes back to the store
  wrongCodes?: number;
  noCodeReason?: string; // delivered without the customer's code
  collected?: { method: "cash" | "upi"; amount: number; at: number };
};

export interface RidersStore {
  riders(): Promise<RiderRecord[]>;
  rider(id: string): Promise<RiderRecord | null>;
  /** False when the ID is taken. */
  addRider(r: RiderRecord): Promise<boolean>;
  /** Read-change-save of one rider, safe against two requests at once. */
  changeRider(id: string, fn: (r: RiderRecord) => RiderRecord): Promise<RiderRecord | null>;
  /** "open": not delivered or cancelled. "delivered": newest delivery first, from `since`. */
  riderOrders(riderId: string, q: { state: "open" | "delivered"; since?: number; limit: number; offset?: number }): Promise<OrderRecord[]>;
  /** All cash this rider ever collected (before deposits). */
  riderCash(riderId: string): Promise<number>;
}
