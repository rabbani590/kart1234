"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { STAFF, type Staff } from "@/lib/packer";

// Mock store-staff sign-in for the packer screen. The orders store reads the
// saved key ("kart-staff") to know a packer is on shift on this device.
type StaffState = {
  staff: Staff | null;
  signIn: (id: string, pin: string) => boolean;
  signOut: () => void;
};

export const useStaff = create<StaffState>()(
  persist(
    (set) => ({
      staff: null,
      signIn: (id, pin) => {
        const s = STAFF.find((x) => x.id === id.trim().toUpperCase());
        if (!s || pin !== s.pin) return false;
        set({ staff: s });
        return true;
      },
      signOut: () => set({ staff: null }),
    }),
    { name: "kart-staff", skipHydration: true },
  ),
);
