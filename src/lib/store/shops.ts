"use client";

// Local shops on this device: the pages of the shops someone opened, so the cart can show and
// price their items (also after a reload), and the shop the cart is from.
import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setShopItems } from "@/lib/api";
import { apiFetch } from "@/lib/backend";
import { baseId, shopIdOf, shopOfItems, type ShopItemView, type ShopView } from "@/lib/shops";
import { useCart } from "@/lib/store/cart";
import { useLocation } from "@/lib/store/location";

type Reach = { delivers: boolean; paused: boolean; etaMinutes: number };
export type ShopPage = {
  shop: ShopView;
  sections: string[];
  items: ShopItemView[];
  removed: ShopItemView[]; // in the cart, but the shop doesn't sell them any more
  reach: Record<string, Reach>; // by delivery area
  gone?: boolean; // the shop has left, or is turned off
  at: number;
};
type Answer = { shop: ShopView & { paused: boolean }; delivers: boolean; sections: string[]; items: ShopItemView[] };

const KEEP = 6; // shops remembered on the device
const FRESH_MS = 20_000;

export const useShops = create<{ pages: Record<string, ShopPage> }>()(
  persist(() => ({ pages: {} }), { name: "kart-shops", skipHydration: true }), // loaded in <CartHydrator />, before the cart
);

const cartShop = () => shopOfItems(Object.keys(useCart.getState().items).map(Number)) ?? null;

useShops.subscribe((s) => {
  // Items a shop removed stay known but out of stock, so the cart can say so.
  setShopItems(Object.values(s.pages).flatMap((p) => [...p.items, ...p.removed]));
});

const loading = new Map<string, Promise<ShopPage | null>>();

/** Gets the shop's items, prices and hours. Null when the shop isn't there (or can't be reached). */
export function loadShop(id: string, areaId: string, force = false): Promise<ShopPage | null> {
  const have = useShops.getState().pages[id];
  if (!force && have && !have.gone && have.reach[areaId] && Date.now() - have.at < FRESH_MS) return Promise.resolve(have);
  const key = `${id}|${areaId}`;
  const running = loading.get(key);
  if (running) return running;
  const work = apiFetch<Answer>(`/api/shops/${encodeURIComponent(id)}?areaId=${encodeURIComponent(areaId)}`)
    .then((r) => {
      const old = useShops.getState().pages[id];
      if (!r.ok) {
        if (r.status === 404 && old) save(id, { ...old, gone: true, at: Date.now() });
        return null;
      }
      const { shop, delivers, sections, items } = r.data;
      const now = new Set(items.map((p) => p.id));
      const inCart = new Set(Object.keys(useCart.getState().items).map((x) => baseId(Number(x))));
      const removed = [...(old?.items ?? []), ...(old?.removed ?? [])]
        .filter((p) => !now.has(p.id) && inCart.has(p.id))
        .map((p) => ({ ...p, stock: 0, inStock: false }));
      const page: ShopPage = {
        shop,
        sections,
        items,
        removed,
        reach: { ...old?.reach, [areaId]: { delivers, paused: shop.paused, etaMinutes: shop.etaMinutes } },
        at: Date.now(),
      };
      save(id, page);
      return page;
    })
    .finally(() => loading.delete(key));
  loading.set(key, work);
  return work;
}

function save(id: string, page: ShopPage) {
  const keep = cartShop();
  const others = Object.entries(useShops.getState().pages)
    .filter(([k]) => k !== id)
    .sort(([a, x], [b, y]) => Number(b === keep) - Number(a === keep) || y.at - x.at)
    .slice(0, KEEP - 1);
  useShops.setState({ pages: { ...Object.fromEntries(others), [id]: page } });
}

/** Loads a shop's page now and once a minute while the screen is open. */
export function useShopRefresh(id: string | null, areaId: string) {
  useEffect(() => {
    if (!id) return;
    void loadShop(id, areaId);
    const timer = setInterval(() => void loadShop(id, areaId, true), 60_000);
    return () => clearInterval(timer);
  }, [id, areaId]);
}

/** The local shop the cart is from, or null when it is Pakkinti Basket's own products (or empty). */
export function useCartShop(addressAreaId?: string) {
  const id = useCart((s) => shopOfItems(Object.keys(s.items).map(Number)) ?? null);
  const picked = useLocation((s) => s.area.id);
  const areaId = addressAreaId ?? picked;
  const page = useShops((s) => (id ? s.pages[id] : undefined));
  useShopRefresh(id, areaId);
  if (!id) return null;
  return { id, page, shop: page?.shop, gone: !!page?.gone, reach: page?.reach[areaId] };
}

/** One item of a shop with today's stock, for the ADD button. */
export function useShopItem(id: number) {
  return useShops((s) => {
    const page = s.pages[shopIdOf(id) ?? ""];
    const item = baseId(id);
    return page?.items.find((p) => p.id === item) ?? page?.removed.find((p) => p.id === item);
  });
}
