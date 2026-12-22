// What the admin's own tools keep: the log of price and setting changes, and referrals.
export type ChangeBy = { role: "admin" | "owner" | "packer" | "system"; id: string; name: string };
export const CHANGE_KINDS = ["price", "product", "setting", "town", "store", "promotion"] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
export type ChangeValue = string | number | boolean | null;
export type ChangedField = { field: string; from: ChangeValue; to: ChangeValue };

export type ChangeEntry = {
  id: string;
  at: number;
  by: ChangeBy;
  kind: ChangeKind;
  what: string; // the product, setting or town: "Sona Masoori Rice (5 kg)"
  ref?: string; // its id
  storeId?: string; // whose price, when it is only one store's
  fields: ChangedField[];
};

export type Referral = {
  friendId: string; // one per friend, ever
  referrerId: string;
  at: number;
  promised: { referrer: number; friend: number; minOrder: number }; // the offer when the friend joined
  rewardedAt?: number;
  orderId?: string; // the delivered order that earned it
  referrerReward?: number;
  friendReward?: number;
};

export interface OpsStore {
  addChanges(list: ChangeEntry[]): Promise<void>;
  /** Newest first. `after` (the last entry of the page before) gets the next page. */
  changes(q: { kind?: ChangeKind; search?: string; after?: { at: number; id: string }; limit: number }): Promise<ChangeEntry[]>;

  /** When each customer who joined from `start` up to `end` did so (deleted accounts left out). */
  joinedBetween(start: number, end: number): Promise<number[]>;
  /** The time of each customer's first order that wasn't cancelled. */
  firstOrders(userIds: string[]): Promise<Record<string, number>>;

  /** This customer's own code; `fresh` is saved when they have none. False when `fresh` belongs to someone else. */
  referralCode(userId: string, fresh: string): Promise<string | false>;
  referrerOf(code: string): Promise<string | null>;
  /** False when this friend was already referred, or the referrer reached `max` friends. */
  addReferral(r: Referral, max: number): Promise<boolean>;
  referralOf(friendId: string): Promise<Referral | null>;
  referralsBy(userId: string): Promise<Referral[]>;
  /** Newest first, with the totals of all of them. */
  referrals(limit: number): Promise<{ list: Referral[]; total: number; rewarded: number; paid: number }>;
  /** Pays both wallets in one step, once. False when it was already paid or there is no referral. */
  rewardReferral(friendId: string, pay: { orderId: string; at: number; referrer: number; friend: number }): Promise<boolean>;
}
