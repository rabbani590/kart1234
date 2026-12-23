"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Address } from "@/lib/types";

export const DEFAULT_CITY = "Vuyyuru";
export const DEFAULT_STATE = "Andhra Pradesh";
export const DEFAULT_PINCODE = "521165";

export type Profile = { name: string; phone: string; email: string };
export type AddressInput = Omit<Address, "id" | "isDefault"> & { isDefault?: boolean };

type AccountState = {
  hydrated: boolean;
  profile: Profile;
  addresses: Address[];
  updateProfile: (p: Partial<Profile>) => void;
  addAddress: (a: AddressInput) => string;
  updateAddress: (id: string, a: AddressInput) => void;
  removeAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
};

const newId = () => Math.random().toString(36).slice(2, 10);

// Makes exactly one item the default (the first one if none is chosen).
function withDefault<T extends { id: string; isDefault: boolean }>(list: T[], id?: string): T[] {
  const target = id ?? list.find((x) => x.isDefault)?.id ?? list[0]?.id;
  return list.map((x) => ({ ...x, isDefault: x.id === target }));
}

export const useAccount = create<AccountState>()(
  persist(
    (set) => ({
      hydrated: false,
      profile: { name: "", phone: "", email: "" },
      addresses: [],
      updateProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      addAddress: (a) => {
        const id = newId();
        set((s) => ({
          addresses: withDefault(
            [...s.addresses, { ...a, id, isDefault: false }],
            a.isDefault || s.addresses.length === 0 ? id : undefined,
          ),
        }));
        return id;
      },
      updateAddress: (id, a) =>
        set((s) => ({
          addresses: withDefault(
            s.addresses.map((x) => (x.id === id ? { ...x, ...a, id, isDefault: x.isDefault } : x)),
            a.isDefault ? id : undefined,
          ),
        })),
      removeAddress: (id) => set((s) => ({ addresses: withDefault(s.addresses.filter((x) => x.id !== id)) })),
      setDefaultAddress: (id) => set((s) => ({ addresses: withDefault(s.addresses, id) })),
    }),
    {
      name: "kart-account",
      partialize: (s) => ({ profile: s.profile, addresses: s.addresses }),
      skipHydration: true, // hydrated on the client by <AccountHydrator />
      onRehydrateStorage: () => () => useAccount.setState({ hydrated: true }),
    },
  ),
);

/** Loads saved account data once on the client. Safe to call from any component. */
export function hydrateAccount() {
  if (!useAccount.getState().hydrated) void useAccount.persist.rehydrate();
}

export const defaultAddress = (s: Pick<AccountState, "addresses">) =>
  s.addresses.find((a) => a.isDefault) ?? s.addresses[0] ?? null;

export const formatAddress = (a: Address) =>
  [a.line1, a.area, a.landmark, `${a.city}, ${a.state} ${a.pincode}`].filter(Boolean).join(", ");
