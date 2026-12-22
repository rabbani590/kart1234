// Khata, family, wallet and regular-list part of the data store (see types.ts).
import type { KhataPayment, KhataPurchase, KhataStatus } from "@/lib/khata";
import type { Relation } from "@/lib/family";
import type { Address } from "@/lib/types";
import type { OrderRecord } from "./types";

export type KhataAccount = {
  status: KhataStatus; // "none" = closed or never opened
  limit: number;
  name: string;
  phone: string;
  appliedAt?: number;
  approvedAt?: number;
};
export type KhataState = {
  account: KhataAccount | null;
  payments: KhataPayment[]; // newest first
  bought: KhataPurchase[]; // khata orders that were not cancelled, newest first
};

export type MemberRecord = {
  id: string;
  userId?: string; // set once this person has joined with their own login
  name: string;
  phone: string;
  relation: Relation;
  owner?: boolean;
  limit?: number; // monthly spending limit in rupees
};
export type FamilyRecord = {
  id: string;
  name: string;
  code: string; // without the "PB-" in front
  ownerId: string; // the family shares this person's Pakkinti wallet
  homeAddress?: Omit<Address, "id">;
  createdAt: number;
  members: MemberRecord[];
};

export type RegularListRecord = { items: Record<number, number>; updatedAt: number; lastAddedAt: number };

/** Someone tried to be in two families at once. */
export class AlreadyInFamily extends Error {}

/** Extra checks and the wallet charge, done in the same step that takes the stock. */
export type OrderCharge = {
  userId: string;
  /** Whose Pakkinti wallet and family limits apply: the family owner, or the user. */
  walletUserId: string;
  /** Rupees to take from that wallet (0 = not paid by Pakkinti wallet). */
  walletAmount: number;
  khata: boolean; // load the khata for `check`
  coupon?: string; // look up whether this customer used it before (cancelled orders don't count)
  member?: { id: string; since: number }; // load what this family member spent since then
  /** Throws to refuse the order. Runs while the accounts are locked. */
  check: (s: { balance: number; khata?: KhataState; memberSpent?: number; couponUsed?: boolean }) => void;
};

export interface AccountsStore {
  /** Adds money to a wallet. `check` sees the balance first and can throw. With an `id` the money is added only once. */
  creditWallet(userId: string, amount: number, note: string, check?: (balance: number) => void, id?: string): Promise<void>;

  khata(userId: string): Promise<KhataState>;
  /** Read-change-save of one khata, safe against two requests at once. */
  changeKhata(userId: string, fn: (s: KhataState) => { account?: KhataAccount; payment?: KhataPayment }): Promise<KhataState>;
  /** Everyone who ever asked for a khata (store admin). */
  listKhatas(): Promise<({ userId: string } & KhataState)[]>;

  familyOf(userId: string): Promise<FamilyRecord | null>;
  familyByCode(code: string): Promise<FamilyRecord | null>;
  /** Throws AlreadyInFamily. */
  createFamily(f: FamilyRecord): Promise<void>;
  /** Read-change-save; return null to delete the family. Throws AlreadyInFamily. */
  changeFamily(id: string, fn: (f: FamilyRecord) => FamilyRecord | null): Promise<FamilyRecord | null>;
  /** What each member spent since then (cancelled orders left out). */
  memberSpend(memberIds: string[], since: number): Promise<Record<string, number>>;
  memberOrders(memberIds: string[], limit: number): Promise<OrderRecord[]>;

  regularList(userId: string): Promise<RegularListRecord>;
  saveRegularList(userId: string, list: RegularListRecord): Promise<void>;
}
