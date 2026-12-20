"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type NotificationState = {
  read: string[];
  markRead: (id: string) => void;
  markAll: (ids: string[]) => void;
};

export const useNotificationState = create<NotificationState>()(
  persist(
    (set) => ({
      read: [],
      markRead: (id) => set((s) => (s.read.includes(id) ? s : { read: [...s.read, id] })),
      markAll: (ids) => set({ read: ids }),
    }),
    { name: "kart-notifications", skipHydration: true },
  ),
);
