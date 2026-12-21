"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { RIDER_ACCOUNTS, type RiderAccount } from "@/lib/rider";

// Mock rider sign-in for the rider app. The orders store reads the saved key
// ("kart-rider") to assign new orders to the rider who is online on this device.
type RiderState = {
  rider: RiderAccount | null;
  online: boolean;
  signIn: (id: string, pin: string) => boolean;
  signOut: () => void;
  setOnline: (online: boolean) => void;
};

export const useRiderSession = create<RiderState>()(
  persist(
    (set) => ({
      rider: null,
      online: false,
      signIn: (id, pin) => {
        const r = RIDER_ACCOUNTS.find((x) => x.id === id.trim().toUpperCase());
        if (!r || pin !== r.pin) return false;
        set({ rider: r, online: true });
        return true;
      },
      signOut: () => set({ rider: null, online: false }),
      setOnline: (online) => set({ online }),
    }),
    { name: "kart-rider", skipHydration: true },
  ),
);

// Rider who is signed in and online on this device, read straight from storage
// so the orders store can use it without loading this store first.
export function riderOnDuty(): RiderAccount | null {
  try {
    const s = JSON.parse(localStorage.getItem("kart-rider") ?? "null")?.state;
    if (!s?.rider || !s.online) return null;
    return RIDER_ACCOUNTS.find((r) => r.id === s.rider.id) ?? null;
  } catch {
    return null;
  }
}
