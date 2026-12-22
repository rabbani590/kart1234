// The shop as this phone sees it: store settings, delivery area, products and stock.
// Products are loaded whole (a few hundred) and kept on the phone, so browsing is instant
// and still works for a while without internet. The server checks everything again at checkout.
import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, APP_VERSION, PLATFORM } from "./api";
import { useShops, type ShopPage } from "./shops";
import { appStorage } from "./storage";
import type { AppConfig, Area, Category, Product } from "./types";
import { baseId, hasOptions, pickedItem, setProducts } from "./website";

type Shop = {
  config: AppConfig | null;
  categories: Category[];
  products: Product[];
  loadedAt: number;
  loadedFor: string; // area id the stock is for
  areaId: string | null; // picked by the customer
  loading: boolean;
  error: string | null;
  load: (force?: boolean) => Promise<void>;
  loadConfig: () => Promise<void>;
  setArea: (id: string) => void;
};

const FRESH_MS = 60_000;
const PAGE = 100;

async function allProducts(areaId: string) {
  const page = (n: number) => api<{ items: Product[]; total: number }>(`/api/products?limit=${PAGE}&page=${n}&areaId=${areaId}`);
  const first = await page(1);
  if (!first.ok) return first;
  const count = Math.ceil(first.data.total / PAGE);
  const rest = await Promise.all(Array.from({ length: Math.max(0, count - 1) }, (_, i) => page(i + 2)));
  const items = [...first.data.items];
  for (const r of rest) {
    if (!r.ok) return r;
    items.push(...r.data.items);
  }
  // A product can move between pages if the list changes meanwhile.
  return { ok: true as const, data: [...new Map(items.map((p) => [p.id, p])).values()] };
}

export const useShop = create<Shop>()(
  persist(
    (set, get) => ({
      config: null,
      categories: [],
      products: [],
      loadedAt: 0,
      loadedFor: "",
      areaId: null,
      loading: false,
      error: null,
      load: async (force) => {
        const s = get();
        const area = s.areaId ?? "";
        if (!force && s.loadedFor === area && Date.now() - s.loadedAt < FRESH_MS) return;
        set({ loading: true });
        const [cats, products] = await Promise.all([
          api<{ categories: Category[] }>(`/api/categories?areaId=${area}`),
          allProducts(area),
          get().loadConfig(),
        ]);
        if ((get().areaId ?? "") !== area) return; // another area was picked meanwhile; its own load is running
        if (cats.ok && products.ok) {
          set({ categories: cats.data.categories, products: products.data, loadedAt: Date.now(), loadedFor: area, loading: false, error: null });
        } else {
          set({ loading: false, error: !cats.ok ? cats.error : !products.ok ? products.error : null });
        }
      },
      loadConfig: async () => {
        const r = await api<AppConfig>(`/api/app/config?platform=${PLATFORM}&version=${APP_VERSION}`);
        if (r.ok) set({ config: r.data });
      },
      setArea: (areaId) => {
        set({ areaId });
        void get().load(true);
      },
    }),
    {
      name: "kart-shop",
      storage: appStorage,
      partialize: ({ config, categories, products, areaId, loadedFor }) => ({ config, categories, products, areaId, loadedFor }),
    },
  ),
);

// Pakkinti AI and the list readers match against the same products.
useShop.subscribe((s, was) => {
  if (s.products !== was.products) setProducts(s.products);
});

/** The picked delivery area; the first one until the customer picks. */
export function useArea(): Area | undefined {
  const areas = useShop((s) => s.config?.serviceAreas);
  const id = useShop((s) => s.areaId);
  return areas?.find((a) => a.id === id) ?? areas?.[0];
}

export function useProducts() {
  const products = useShop((s) => s.products);
  const pages = useShops((s) => s.pages);
  return useMemo(() => index(products, pages), [products, pages]);
}

type Pages = Record<string, ShopPage>;
let last: { from: Product[]; pages: Pages; to: ReturnType<typeof makeIndex> } | null = null;
function index(products: Product[], pages: Pages) {
  if (last?.from !== products || last.pages !== pages) last = { from: products, pages, to: makeIndex(products, pages) };
  return last.to;
}
/**
 * `list` and `groups` are Pakkinti Basket's own products; `byId` also finds the items of local shops,
 * and a size with add-ons ("Full + Raita") by its own number.
 */
function makeIndex(products: Product[], pages: Pages) {
  const items = new Map([...products, ...Object.values(pages).flatMap((x) => x.items)].map((p) => [p.id, p]));
  const groups = new Map<string, Product[]>();
  for (const p of products) groups.set(p.group, [...(groups.get(p.group) ?? []), p]);
  for (const g of groups.values()) g.sort((a, b) => a.price - b.price);
  const picked = new Map<number, Product>();
  const get = (id: number): Product | undefined => {
    const p = items.get(baseId(id));
    if (!p || (id === p.id && !hasOptions(p))) return p;
    const known = picked.get(id);
    if (known) return known;
    const choice = pickedItem(p, id);
    // A size or add-on that is sold out or gone stays in the cart, marked as sold out.
    const line: Product = choice && !choice.optionOff ? choice : { ...(choice ?? p), id, stock: 0, inStock: false };
    picked.set(id, line);
    return line;
  };
  return { list: products, byId: { get, has: (id: number) => items.has(baseId(id)) }, groups };
}
export const productIndex = () => index(useShop.getState().products, useShops.getState().pages);

/** The size to offer for a kind of item: the cheapest one in stock. */
export function productForGroup(groups: ReturnType<typeof makeIndex>["groups"], group: string) {
  const sizes = groups.get(group) ?? [];
  return sizes.find((p) => p.inStock) ?? sizes[0];
}

/** One card per item: pack sizes share a card. Shows a size that is in stock when there is one. */
export function onePerGroup(list: Product[]) {
  const seen = new Map<string, Product>();
  for (const p of list) {
    const has = seen.get(p.group);
    if (!has || (!has.inStock && p.inStock)) seen.set(p.group, p);
  }
  return [...seen.values()];
}

/** The delivery area an address belongs to: the picked one when it has the same pincode. */
export function areaFor(areas: Area[], address: { pincode: string; area: string; line1: string; city: string }, picked: string | null) {
  const same = areas.filter((a) => a.pincode === address.pincode);
  const text = `${address.line1} ${address.area} ${address.city}`.toLowerCase();
  return (
    same.find((a) => [a.name, ...a.villages].some((v) => text.includes(v.toLowerCase()))) ??
    same.find((a) => a.id === picked) ??
    same[0]
  );
}
