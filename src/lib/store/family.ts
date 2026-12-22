"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { accountFetch } from "@/lib/account-fetch";
import type { Relation } from "@/lib/family";
import { hydrationHook } from "@/lib/store/hydrate";
import type { Address } from "@/lib/types";

// Family account: one account the whole family orders from, with one shared home
// address and the shared Pakkinti Wallet. The server keeps it (src/server/family.ts), so
// members use it from their own phones; this is the last copy it sent.

export { RELATIONS, type Relation } from "@/lib/family";

export type Member = {
  id: string;
  name: string;
  phone: string;
  relation: Relation;
  owner?: boolean; // manages the family: adds members, sets limits
  joined?: boolean; // has logged in with their own phone
  limit?: number | null; // monthly spend limit in ₹ (0 or missing = no limit)
  spent?: number; // this month
};
type MemberInput = { name: string; phone: string; relation: Relation; limit?: number };
type HomeAddress = Omit<Address, "id">;

type ServerFamily = {
  name: string;
  code: string;
  me: string;
  isOwner: boolean;
  homeAddress: HomeAddress | null;
  spentThisMonth: number;
  members: Member[];
};

/** Error message, or null when it worked. */
type Result = Promise<string | null>;

type FamilyState = {
  name: string | null; // null = no family yet
  code: string; // invite code
  members: Member[];
  myId: string | null; // the member this login belongs to
  meId: string | null; // who is ordering now (the owner can switch to anyone)
  isOwner: boolean;
  homeAddress: HomeAddress | null;
  spentThisMonth: number;
  synced: boolean; // false only for a family made on this phone before the server kept them
  load: () => Promise<void>;
  create: (name: string, myName: string) => Result;
  join: (code: string) => Result;
  addMember: (m: MemberInput) => Result;
  updateMember: (id: string, change: Partial<MemberInput>) => Result;
  removeMember: (id: string) => Result;
  setMe: (id: string) => void;
  setHome: (a: Address) => Result;
  leave: () => Result;
  reset: () => void;
};

const EMPTY = { name: null, code: "", members: [], myId: null, meId: null, isOwner: false, homeAddress: null, spentThisMonth: 0, synced: true };

export const useFamily = create<FamilyState>()(
  persist(
    (set, get) => {
      const show = (f: ServerFamily | null) => {
        if (!f) return set(EMPTY);
        const chosen = get().meId;
        set({
          name: f.name,
          code: f.code,
          members: f.members,
          myId: f.me,
          meId: f.isOwner && f.members.some((m) => m.id === chosen) ? chosen : f.me,
          isOwner: f.isOwner,
          homeAddress: f.homeAddress,
          spentThisMonth: f.spentThisMonth,
          synced: true,
        });
      };
      const call = async (path: string, method = "GET", body?: unknown): Result => {
        const r = await accountFetch<{ family: ServerFamily | null }>(path, { method, body });
        if (r.ok) show(r.data.family);
        return r.ok ? null : r.error;
      };
      return {
        ...EMPTY,
        synced: false,
        load: async () => {
          const r = await accountFetch<{ family: ServerFamily | null }>("/api/family");
          if (!r.ok) return;
          const local = get();
          if (!r.data.family && !local.synced && local.name) {
            // Made on this phone before the server kept families: move it over once.
            const me = local.members.find((m) => m.owner);
            const members = local.members
              .filter((m) => !m.owner)
              .map((m) => ({ name: m.name, phone: m.phone, relation: m.relation, ...(m.limit ? { limit: m.limit } : {}) }));
            await call("/api/family", "POST", { name: local.name, myName: me?.name, members });
          } else show(r.data.family);
        },
        create: (name, myName) => call("/api/family", "POST", { name, myName }),
        join: (code) => call("/api/family/join", "POST", { code }),
        addMember: (m) => call("/api/family/members", "POST", m),
        updateMember: (id, change) => call(`/api/family/members/${encodeURIComponent(id)}`, "PATCH", change),
        removeMember: (id) => call(`/api/family/members/${encodeURIComponent(id)}`, "DELETE"),
        setMe: (meId) => set({ meId }),
        setHome: (homeAddress) => call("/api/family", "PATCH", { homeAddress }),
        leave: async () => {
          if (get().synced) return call("/api/family/leave", "POST", {});
          set(EMPTY); // never reached the server
          return null;
        },
        reset: () => set(EMPTY),
      };
    },
    { name: "kart-family", skipHydration: true },
  ),
);

export const useFamilyHydrated = hydrationHook(useFamily, "kart-family");
