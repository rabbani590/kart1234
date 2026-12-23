"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { logoutApi, saveName } from "@/lib/auth";
import { useDiet } from "@/lib/store/diet";

export type User = {
  phone: string; // 10-digit Indian mobile number, without +91
  name?: string;
};

type UserState = {
  user: User | null;
  loginOpen: boolean;
  login: (user: User) => void;
  logout: () => void; // also ends the session on the server
  forget: () => void; // local only: the server says this device is no longer logged in
  setName: (name: string) => void;
  setLoginOpen: (open: boolean) => void;
};

export const useUser = create<UserState>()(
  persist(
    (set) => ({
      user: null,
      loginOpen: false,
      login: (user) => set({ user, loginOpen: false }),
      logout: () => {
        void logoutApi();
        useDiet.getState().clear(); // food needs are private: nothing stays for the next person on this phone
        set({ user: null });
      },
      forget: () => set({ user: null }),
      setName: (name) => {
        void saveName(name);
        set((s) => (s.user ? { user: { ...s.user, name } } : {}));
      },
      setLoginOpen: (loginOpen) => set({ loginOpen }),
    }),
    {
      name: "kart-user",
      partialize: (s) => ({ user: s.user }),
      skipHydration: true, // hydrated once on the client in <LoginModal />
    },
  ),
);
