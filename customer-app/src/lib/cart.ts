// The cart lives on this phone. Prices always come from the server's bill.
// It holds items from one place at a time: Pakkinti Basket, or one local shop.
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { productIndex, useProducts } from "./shop";
import { shopOf, useShops } from "./shops";
import { appStorage } from "./storage";
import type { Product } from "./types";
import { baseId } from "./website";

export const MAX_QTY = 20; // the server's limit for one item

type Item = { id: number; qty: number };

type Cart = {
  items: Record<number, number>;
  coupon: string | null;
  tip: number;
  /** Items waiting for the answer to "Start a new cart?", because the cart holds another shop's items. */
  ask: Item[] | null;
  answer: (startNew: boolean) => void;
  setQty: (id: number, qty: number) => void;
  /** Adds many items; answers how many could be added. */
  addMany: (list: Item[]) => number;
  setCoupon: (c: string | null) => void;
  setTip: (n: number) => void;
  clear: () => void;
};

/** How many are in the cart of one item, whatever the size and add-ons: they share its stock. */
const taken = (items: Record<number, number>, id: number) => Object.entries(items).reduce((n, [x, q]) => (baseId(Number(x)) === baseId(id) ? n + q : n), 0);
/** The most the cart can hold of this line, next to what it holds already. */
const most = (id: number, items: Record<number, number>) =>
  Math.max(0, Math.min(MAX_QTY, (productIndex().byId.get(id)?.stock ?? 0) - taken(items, id) + (items[id] ?? 0)));

/** The shop the cart's items are from: null for Pakkinti Basket, undefined for an empty cart. */
export const cartShop = (items: Record<number, number>) => {
  const [first] = Object.keys(items);
  return first === undefined ? undefined : shopOf(Number(first));
};
const fromElsewhere = (items: Record<number, number>, id: number) => {
  const at = cartShop(items);
  return at !== undefined && at !== shopOf(id);
};

export const useCart = create<Cart>()(
  persist(
    (set, get) => ({
      items: {},
      coupon: null,
      tip: 0,
      ask: null,
      answer: (startNew) => {
        const list = get().ask;
        set(startNew ? { ask: null, items: {}, coupon: null } : { ask: null });
        if (startNew && list) get().addMany(list);
      },
      setQty: (id, qty) => {
        if (qty > 0 && fromElsewhere(get().items, id)) return set({ ask: [{ id, qty }] });
        set((s) => {
          const items = { ...s.items };
          // Taking away always works, even when the item has sold out.
          const n = qty > (items[id] ?? 0) ? Math.min(qty, Math.max(most(id, items), items[id] ?? 0)) : qty;
          if (n > 0) items[id] = n;
          else delete items[id];
          return { items };
        });
      },
      addMany: (list) => {
        if (list[0] && fromElsewhere(get().items, list[0].id)) {
          set({ ask: list });
          return list.filter((x) => most(x.id, {}) > 0).length;
        }
        const items = { ...get().items };
        let added = 0;
        for (const { id, qty } of list) {
          const n = Math.min((items[id] ?? 0) + qty, most(id, items));
          if (n > (items[id] ?? 0)) {
            items[id] = n;
            added++;
          }
        }
        set({ items });
        return added;
      },
      setCoupon: (coupon) => set({ coupon }),
      setTip: (tip) => set({ tip }),
      clear: () => set({ items: {}, coupon: null, tip: 0 }),
    }),
    { name: "kart-cart", storage: appStorage, partialize: ({ items, coupon, tip }) => ({ items, coupon, tip }) },
  ),
);

export type CartLine = { product: Product; qty: number };

export function useCartLines() {
  const items = useCart((s) => s.items);
  const { byId } = useProducts();
  return useMemo(() => {
    const lines: CartLine[] = [];
    for (const [id, qty] of Object.entries(items)) {
      const product = byId.get(Number(id));
      if (product) lines.push({ product, qty });
    }
    return {
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: lines.reduce((n, l) => n + l.qty * l.product.price, 0),
      saved: lines.reduce((n, l) => n + l.qty * (l.product.mrp - l.product.price), 0),
      short: lines.filter((l) => taken(items, l.product.id) > l.product.stock),
    };
  }, [items, byId]);
}

/** The local shop this cart is from; undefined when it is Pakkinti Basket's own. */
export function useCartShop() {
  const id = useCart((s) => cartShop(s.items));
  return useShops((s) => (id ? s.pages[id]?.shop : undefined));
}

/** Gets today's prices and stock for a cart from a local shop. */
export async function refreshCartShop(areaId: string | undefined) {
  const id = cartShop(useCart.getState().items);
  if (!id) return;
  await useShops.getState().loadShop(id, areaId);
}
