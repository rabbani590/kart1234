// Family account: one shared address and Pakkinti wallet, with monthly limits. The server keeps it.
import { create } from "zustand";
import { api } from "./api";
import { useSession } from "./session";
import type { Address } from "./types";

export const RELATIONS = ["Spouse", "Father", "Mother", "Son", "Daughter", "Brother", "Sister", "Grandparent", "Other"] as const;
export type Relation = (typeof RELATIONS)[number] | "Self";

export type Member = {
  id: string;
  name: string;
  phone: string;
  relation: Relation;
  owner: boolean; // adds members and sets limits
  joined: boolean; // has logged in on their own phone
  limit: number | null; // rupees a month
  spent: number; // this month
  left: number | null;
};
export type Family = {
  name: string;
  code: string;
  me: string;
  isOwner: boolean;
  homeAddress: Omit<Address, "id"> | null;
  spentThisMonth: number;
  members: Member[];
};

type State = {
  family: Family | null | undefined; // undefined: not loaded yet
  buyerId: string | null; // the member the owner is ordering for
  error: string;
  load: () => Promise<void>;
  /** Runs a change; answers the error message, or "" when it worked. */
  change: (path: string, method: string, body?: unknown) => Promise<string>;
  setBuyer: (id: string) => void;
};

const NONE = { family: undefined, buyerId: null, error: "" };

export const useFamily = create<State>()((set) => ({
  ...NONE,
  load: async () => {
    const who = useSession.getState().user?.id;
    const r = await api<{ family: Family | null }>("/api/family");
    if (who !== useSession.getState().user?.id) return;
    set(r.ok ? { family: r.data.family, error: "" } : { error: r.error });
  },
  change: async (path, method, body) => {
    const r = await api<{ family?: Family | null }>(path, { method, body });
    if (!r.ok) return r.error;
    set({ family: r.data.family ?? null });
    return "";
  },
  setBuyer: (buyerId) => set({ buyerId }),
}));

useSession.subscribe((s, was) => {
  if (s.user?.id !== was.user?.id) useFamily.setState(NONE);
});

/** Who this order is for: the member the owner picked, else the person logged in. */
export function useBuyer(): Member | undefined {
  const { family, buyerId } = useFamily();
  return (family?.isOwner && family.members.find((m) => m.id === buyerId)) || family?.members.find((m) => m.id === family.me);
}
