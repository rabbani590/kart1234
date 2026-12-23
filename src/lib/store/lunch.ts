"use client";

// The office group lunch this person is choosing dishes for. While it is set, their cart from that
// restaurant goes to the lunch instead of the checkout.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { loadShop } from "@/lib/store/shops";
import { useCart } from "@/lib/store/cart";
import { shopOfItems } from "@/lib/shops";
import type { Lunch } from "@/lib/lunch";

export type ActiveLunch = { code: string; shopId: string; by: string | null; mine: boolean; closesAt: number; name?: string };
const FORGET_MS = 2 * 3600_000; // after closing

export const useLunch = create<{ active: ActiveLunch | null; setActive: (l: ActiveLunch | null) => void }>()(
  persist((set) => ({ active: null, setActive: (active) => set({ active }) }), {
    name: "kart-lunch",
    skipHydration: true, // loaded in <CartHydrator />
    merge: (saved, now) => {
      const active = (saved as { active?: ActiveLunch | null } | undefined)?.active ?? null;
      return { ...now, active: active && Date.now() < active.closesAt + FORGET_MS ? active : null };
    },
  }),
);

/** The lunch this cart is for, if any. */
export function useCartLunch() {
  const active = useLunch((s) => s.active);
  const shop = useCart((s) => shopOfItems(Object.keys(s.items).map(Number)));
  return active && shop === active.shopId ? active : null;
}

/** Turns the cart into this person's part of the lunch, starting from what they picked before. */
export async function chooseFor(l: Lunch, name?: string) {
  useLunch.getState().setActive({ code: l.code, shopId: l.shop.id, by: l.startedBy, mine: l.mine, closesAt: l.closesAt, ...(name ? { name } : {}) });
  const before = l.picks.find((p) => p.me)?.lines ?? [];
  if (!before.length) return;
  await loadShop(l.shop.id, l.areaId); // the cart needs the names and prices
  const cart = useCart.getState();
  if (shopOfItems(Object.keys(cart.items).map(Number)) === l.shop.id) cart.clear();
  useCart.getState().addMany(Object.fromEntries(before.map((x) => [x.productId, x.qty])));
}
