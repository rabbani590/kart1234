"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type User = {
  phone: string; // 10-digit Indian mobile number, without +91
  name?: string;
};

type UserState = {
  user: User | null;
  loginOpen: boolean;
  login: (user: User) => void;
  logout: () => void;
  setName: (name: string) => void;
  setLoginOpen: (open: boolean) => void;
};

export const useUser = create<UserState>()(
  persist(
    (set) => ({
      user: null,
      loginOpen: false,
      login: (user) => set({ user, loginOpen: false }),
      logout: () => set({ user: null }),
      setName: (name) => set((s) => (s.user ? { user: { ...s.user, name } } : {})),
      setLoginOpen: (loginOpen) => set({ loginOpen }),
    }),
    {
      name: "kart-user",
      partialize: (s) => ({ user: s.user }),
      skipHydration: true, // hydrated once on the client in <LoginModal />
    },
  ),
);
