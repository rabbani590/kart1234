"use client";

import { openBox, wholeBoxes, type BoxItem } from "@/lib/boxes";
import { productById } from "@/lib/api";
import { useCart } from "@/lib/store/cart";
import { availableStock, useCatalogAdmin, useCatalogHydrated, useCatalogVersion } from "@/lib/store/catalog-admin";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";

/**
 * A ready box as it can be bought now. Null: one of its products is not sold any more.
 * `inCart`: whole boxes' worth in the cart. `canAdd`: the shelf has enough for one more whole box.
 */
export function useBox(items: BoxItem[]) {
  useCatalogVersion();
  const loaded = useCatalogHydrated();
  const ordersLoaded = useOrdersHydrated();
  const stock = useCatalogAdmin((s) => s.stock);
  const deleted = useCatalogAdmin((s) => s.deleted);
  const orders = useOrders((s) => s.orders);
  const cart = useCart((s) => s.items);
  const addMany = useCart((s) => s.addMany);
  const open = openBox({ items }, (id) => (deleted.includes(id) ? undefined : productById(id)));
  if (!open) return null;
  const left = (id: number) => (loaded && ordersLoaded ? availableStock(id, stock, orders) : Infinity);
  return {
    ...open,
    inCart: wholeBoxes(items, (id) => cart[id] ?? 0),
    soldOut: wholeBoxes(items, left) < 1,
    canAdd: wholeBoxes(items, (id) => left(id) - (cart[id] ?? 0)) >= 1,
    add: () => addMany(Object.fromEntries(items.map((i) => [i.id, i.qty]))),
  };
}
