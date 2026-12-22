// Local shops: restaurants, vegetable shops, medical shops and so on, each with its own items and prices.
// A shop's items never mix with Pakkinti Basket's own products; only the cart finds both.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api } from "./api";
import { appStorage } from "./storage";
import type { Product } from "./types";
import { shopIdOf } from "./website";

/** The shop an item belongs to (3000001 is from ST03), or null for Pakkinti Basket's own products. */
export const shopOf = shopIdOf;

export type ShopKind = { id: string; name: string; icon: string; count: number };
export type LocalShop = {
  id: string;
  name: string;
  kind: string;
  icon: string;
  logo?: string; // photo ids, blank when there is none
  photo?: string;
  about?: string;
  address: string;
  phone: string;
  areaName: string;
  licence: string;
  licenceName: string;
  legalName?: string;
  gstin?: string;
  open: boolean;
  inHours?: boolean; // true while not open: the owner closed it for now
  paused?: boolean; // no deliveries to the picked village right now
  opensAt: string;
  closesAt: string;
  allDay: boolean;
  etaMinutes: number;
  itemCount: number;
  rating?: number;
  ratingCount?: number; // 0 until a customer rates it
  sample: string[];
};
export type ShopPage = { shop: LocalShop; delivers: boolean; sections: string[]; items: Product[] };
type Kept = ShopPage & { at: number };

type Shops = {
  /** Shops that deliver to `areaId`; null until loaded. */
  near: { areaId: string; kinds: ShopKind[]; shops: LocalShop[] } | null;
  error: string | null;
  /** Shops opened lately, so a cart from one of them still shows after the app was closed. */
  pages: Record<string, Kept>;
  loadNear: (areaId: string) => Promise<void>;
  /** Today's items and prices of one shop. Answers the error, or null when it worked. */
  loadShop: (id: string, areaId: string | undefined) => Promise<string | null>;
};

const KEEP = 4;
let nearRun = 0;

export const useShops = create<Shops>()(
  persist(
    (set, get) => ({
      near: null,
      error: null,
      pages: {},
      loadNear: async (areaId) => {
        const run = ++nearRun;
        const r = await api<{ kinds: ShopKind[]; shops: LocalShop[] }>(`/api/shops?areaId=${encodeURIComponent(areaId)}`);
        if (run !== nearRun) return; // another village was picked meanwhile
        if (r.ok) set({ near: { areaId, kinds: r.data.kinds, shops: r.data.shops }, error: null });
        else set((s) => ({ error: r.error, near: s.near?.areaId === areaId ? s.near : null }));
      },
      loadShop: async (id, areaId) => {
        const r = await api<ShopPage>(`/api/shops/${encodeURIComponent(id)}?areaId=${encodeURIComponent(areaId ?? "")}`);
        if (!r.ok) {
          // Turned off or gone: its items can't be bought, but the cart must still be able to show them.
          const old = get().pages[id];
          if (r.status === 404 && old) {
            const items = old.items.map((p) => ({ ...p, stock: 0, inStock: false }));
            set({ pages: { ...get().pages, [id]: { ...old, items, shop: { ...old.shop, open: false } } } });
          }
          return r.error;
        }
        const all = Object.entries({ ...get().pages, [id]: { ...r.data, at: Date.now() } });
        set({ pages: Object.fromEntries(all.sort((a, b) => b[1].at - a[1].at)) });
        return null;
      },
    }),
    {
      name: "kart-local-shops",
      storage: appStorage,
      partialize: ({ pages }) => ({ pages: Object.fromEntries(Object.entries(pages).slice(0, KEEP)) }),
    },
  ),
);
