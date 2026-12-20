"use client";

// Mock store-staff login for /admin. Replace with the real staff login when the backend exists.
import { create } from "zustand";
import { persist } from "zustand/middleware";

export const DEMO_ADMIN = { email: "admin@kart.in", password: "kart1234", name: "Store manager" };

type AdminAuthState = {
  name: string | null;
  login: (email: string, password: string) => boolean;
  logout: () => void;
};

export const useAdminAuth = create<AdminAuthState>()(
  persist(
    (set) => ({
      name: null,
      login: (email, password) => {
        const ok = email.trim().toLowerCase() === DEMO_ADMIN.email && password === DEMO_ADMIN.password;
        if (ok) set({ name: DEMO_ADMIN.name });
        return ok;
      },
      logout: () => set({ name: null }),
    }),
    { name: "kart-admin-session", skipHydration: true },
  ),
);
