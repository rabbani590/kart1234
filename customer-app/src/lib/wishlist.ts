// Items the customer marked with a heart. Kept on this phone, like on the website.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { appStorage } from "./storage";

type Wishlist = { ids: number[]; toggle: (id: number) => void };

export const useWishlist = create<Wishlist>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) => set((s) => ({ ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [id, ...s.ids] })),
    }),
    { name: "kart-wishlist", storage: appStorage },
  ),
);
