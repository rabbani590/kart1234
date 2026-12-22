"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiFetch } from "@/lib/backend";
import { STAFF, type Staff } from "@/lib/packer";

// Packer sign-in, checked by the server (POST /api/staff/login). The orders store reads the
// saved key ("kart-staff") to know a packer is on shift on this device.
type StaffState = {
  staff: Staff | null;
  signIn: (id: string, pin: string) => Promise<string | null>; // null = signed in, else the error
  signOut: () => void;
};

export const useStaff = create<StaffState>()(
  persist(
    (set) => ({
      staff: null,
      signIn: async (id, pin) => {
        const r = await apiFetch<{ staff: { id: string; name: string } }>("/api/staff/login", { body: { staffId: id.trim(), pin } });
        if (!r.ok) return r.status === 401 ? "Staff ID or PIN is wrong. Try again." : r.error;
        const s = STAFF.find((x) => x.id === r.data.staff.id);
        set({ staff: { id: r.data.staff.id, name: r.data.staff.name, pin: s?.pin ?? "" } });
        return null;
      },
      signOut: () => {
        void apiFetch("/api/admin/logout", { body: {} });
        set({ staff: null });
      },
    }),
    { name: "kart-staff", skipHydration: true },
  ),
);
