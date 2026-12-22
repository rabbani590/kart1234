// The cart lives on this phone. Prices always come from the server's bill.
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { productIndex, useProducts } from "./shop";
import { appStorage } from "./storage";
import type { Product } from "./types";

export const MAX_QTY = 20; // the server's limit for one item

type Cart = {
  items: Record<number, number>;
  coupon: string | null;
  tip: number;
  setQty: (id: number, qty: number) => void;
  /** Adds many items; answers how many could be added. */
  addMany: (list: { id: number; qty: number }[]) => number;
  setCoupon: (c: string | null) => void;
  setTip: (n: number) => void;
  clear: () => void;
};

const most = (id: number) => Math.min(MAX_QTY, productIndex().byId.get(id)?.stock ?? 0);

export const useCart = create<Cart>()(
  persist(
    (set, get) => ({
      items: {},
      coupon: null,
      tip: 0,
      setQty: (id, qty) =>
        set((s) => {
          const items = { ...s.items };
          // Taking away always works, even when the item has sold out.
          const n = qty > (items[id] ?? 0) ? Math.min(qty, Math.max(most(id), items[id] ?? 0)) : qty;
          if (n > 0) items[id] = n;
          else delete items[id];
          return { items };
        }),
      addMany: (list) => {
        const items = { ...get().items };
        let added = 0;
        for (const { id, qty } of list) {
          const n = Math.min((items[id] ?? 0) + qty, most(id));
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
    { name: "kart-cart", storage: appStorage },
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
      short: lines.filter((l) => l.qty > l.product.stock),
    };
  }, [items, byId]);
}
