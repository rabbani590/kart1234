"use client";

// Store admin login for /admin, checked by the server (POST /api/admin/login sets the
// kart_staff cookie the admin API needs). DEMO_ADMIN works unless ADMIN_EMAIL/PASSWORD are set.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiFetch } from "@/lib/backend";

export const DEMO_ADMIN = { email: "admin@pakkintibasket.in", password: "basket1234", name: "Store manager" };

type AdminAuthState = {
  name: string | null;
  login: (email: string, password: string) => Promise<string | null>; // null = signed in, else the error
  logout: () => void;
};

export const useAdminAuth = create<AdminAuthState>()(
  persist(
    (set) => ({
      name: null,
      login: async (email, password) => {
        const r = await apiFetch<{ staff: { name: string } }>("/api/admin/login", { body: { email: email.trim(), password } });
        if (!r.ok) return r.status === 401 ? "That email and password don't match a staff account." : r.error;
        set({ name: r.data.staff.name });
        return null;
      },
      logout: () => {
        void apiFetch("/api/admin/logout", { body: {} });
        set({ name: null });
      },
    }),
    { name: "kart-admin-session", skipHydration: true },
  ),
);
