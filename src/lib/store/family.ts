"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Order } from "@/lib/orders";
import { hydrationHook } from "@/lib/store/hydrate";

// Family account: one account the whole family orders from, with one shared home
// address and the shared Kart Wallet. Each order records who placed it.
// Frontend only: members live on this phone until the backend can sync them.

export type Relation = "Self" | "Spouse" | "Father" | "Mother" | "Son" | "Daughter" | "Brother" | "Sister" | "Grandparent" | "Other";
export const RELATIONS: Relation[] = ["Self", "Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Other"];

export type Member = {
  id: string;
  name: string;
  phone: string;
  relation: Relation;
  owner?: boolean; // manages the family: adds members, sets limits
  limit?: number; // monthly spend limit in ₹ (0 or missing = no limit)
};

type FamilyState = {
  name: string | null; // null = no family yet
  code: string; // invite code
  members: Member[];
  meId: string | null; // who is using this phone
  homeAddressId: string | null;
  create: (name: string, me: { name: string; phone: string }) => void;
  addMember: (m: Omit<Member, "id">) => void;
  updateMember: (id: string, change: Partial<Member>) => void;
  removeMember: (id: string) => void;
  setMe: (id: string) => void;
  setHome: (id: string | null) => void;
  rename: (name: string) => void;
  leave: () => void;
};

const newId = () => Math.random().toString(36).slice(2, 9);
const newCode = () => "KART-" + Math.random().toString(36).slice(2, 6).toUpperCase();

export const useFamily = create<FamilyState>()(
  persist(
    (set) => ({
      name: null,
      code: "",
      members: [],
      meId: null,
      homeAddressId: null,
      create: (name, me) => {
        const id = newId();
        set({ name: name.trim(), code: newCode(), members: [{ id, name: me.name.trim(), phone: me.phone, relation: "Self", owner: true }], meId: id });
      },
      addMember: (m) => set((s) => ({ members: [...s.members, { ...m, id: newId(), name: m.name.trim() }] })),
      updateMember: (id, change) => set((s) => ({ members: s.members.map((m) => (m.id === id ? { ...m, ...change } : m)) })),
      removeMember: (id) =>
        set((s) => ({ members: s.members.filter((m) => m.id !== id || m.owner), meId: s.meId === id ? (s.members.find((m) => m.owner)?.id ?? null) : s.meId })),
      setMe: (meId) => set({ meId }),
      setHome: (homeAddressId) => set({ homeAddressId }),
      rename: (name) => set({ name: name.trim() }),
      leave: () => set({ name: null, code: "", members: [], meId: null, homeAddressId: null }),
    }),
    { name: "kart-family", skipHydration: true },
  ),
);

export const useFamilyHydrated = hydrationHook(useFamily, "kart-family");

export function monthSpend(orders: Order[], memberId: string, now: number) {
  const d = new Date(now + 5.5 * 3_600_000);
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 5.5 * 3_600_000;
  return orders
    .filter((o) => !o.cancelledAt && o.orderedBy?.id === memberId && o.placedAt >= start)
    .reduce((n, o) => n + o.total, 0);
}
