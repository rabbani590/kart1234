"use client";

import { useCart } from "@/lib/store/cart";
import { availableStock, useCatalogAdmin, useCatalogHydrated } from "@/lib/store/catalog-admin";
import { useOrders } from "@/lib/store/orders";

// Adds a list of items to the cart in one go, skipping what the store has run out of.
// Returns how many lines went in and which product ids were out of stock.
export function useAddKit() {
  const add = useCart((s) => s.add);
  const ready = useCatalogHydrated();
  return (lines: { id: number; qty: number }[]) => {
    const cart = useCart.getState().items;
    const { stock, deleted } = useCatalogAdmin.getState();
    const orders = useOrders.getState().orders;
    let added = 0;
    const out: number[] = [];
    for (const l of lines) {
      const left = !ready ? Infinity : deleted.includes(l.id) ? 0 : availableStock(l.id, stock, orders);
      const room = Math.max(0, left - (cart[l.id] ?? 0));
      const n = Math.min(l.qty, room);
      if (n <= 0) {
        out.push(l.id);
        continue;
      }
      for (let i = 0; i < n; i++) add(l.id);
      added++;
    }
    return { added, out };
  };
}
