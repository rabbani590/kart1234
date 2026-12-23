// The office group lunch this person is choosing dishes for. While it is set, their cart from that
// restaurant goes to the lunch instead of the checkout. Rules and bill: the server (/api/lunch).
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cartShop, useCart } from "./cart";
import { useShops } from "./shops";
import { appStorage } from "./storage";
import type { Lunch } from "./types";

export type ActiveLunch = { code: string; shopId: string; by: string | null; mine: boolean; closesAt: number; name?: string };
const FORGET_MS = 2 * 3600_000; // after closing

export const LUNCH_MINUTES = [15, 30, 60, 120];
/** "1:15 PM" */
export const clock = (at: number) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).toUpperCase();

export const useLunch = create<{ active: ActiveLunch | null; setActive: (l: ActiveLunch | null) => void }>()(
  persist((set) => ({ active: null, setActive: (active) => set({ active }) }), {
    name: "kart-lunch",
    storage: appStorage,
    partialize: ({ active }) => ({ active }),
    merge: (saved, now) => {
      const active = (saved as { active?: ActiveLunch | null } | undefined)?.active ?? null;
      return { ...now, active: active && Date.now() < active.closesAt + FORGET_MS ? active : null };
    },
  }),
);

/** The lunch this cart is for, if any. */
export function useCartLunch() {
  const active = useLunch((s) => s.active);
  const shop = useCart((s) => cartShop(s.items));
  return active && shop === active.shopId ? active : null;
}

/** Turns the cart into this person's part of the lunch, starting from what they picked before. */
export async function chooseFor(l: Lunch, name?: string) {
  useLunch.getState().setActive({ code: l.code, shopId: l.shop.id, by: l.startedBy, mine: l.mine, closesAt: l.closesAt, ...(name ? { name } : {}) });
  const before = l.picks.find((p) => p.me)?.lines ?? [];
  if (!before.length) return;
  await useShops.getState().loadShop(l.shop.id, l.areaId); // the cart needs the names, prices and stock
  if (cartShop(useCart.getState().items) === l.shop.id) useCart.getState().clear();
  useCart.getState().addMany(before.map((x) => ({ id: x.productId, qty: x.qty })));
}
