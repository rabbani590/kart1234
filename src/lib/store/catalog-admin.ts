"use client";

// Store admin's catalogue edits. Saved on the server (GET /api/catalog, PUT /api/admin/catalog)
// and cached in this browser.
// The shop's catalogue (src/lib/data/products.ts) stays the base; this store keeps
// only the changes: edited fields, products added or removed, extra categories and stock.
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { allProducts, baseCatalogue, productById, setCatalogOverlay } from "@/lib/api";
import { categories as baseCategories } from "@/lib/data/categories";
import { products as baseProducts } from "@/lib/data/products";
import type { Order } from "@/lib/orders";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { useOrders, useOrdersHydrated } from "@/lib/store/orders";
import { pullCatalog, pushProduct } from "@/lib/store-sync";
import { baseId, isShopItem } from "@/lib/shops";
import { useCart } from "@/lib/store/cart";
import { useShopItem } from "@/lib/store/shops";
import type { Category, Product } from "@/lib/types";

export type ProductEdit = Partial<
  Pick<Product, "name" | "brand" | "category" | "subcategory" | "unit" | "price" | "mrp" | "icon" | "description" | "tags" | "nutrition" | "food">
>;
export type StockEntry = { qty: number; setAt: number }; // qty on shelf when it was last counted
export type ProductDraft = Required<Omit<ProductEdit, "tags" | "nutrition" | "food">> & Pick<ProductEdit, "tags" | "nutrition" | "food">;

export const LOW_STOCK = 5;

type CatalogAdminState = {
  edits: Record<number, ProductEdit>;
  added: Product[];
  deleted: number[];
  stock: Record<number, StockEntry>;
  extraCategories: Category[];
  extraSubcategories: Record<string, string[]>; // category slug -> added subcategories
  saveProduct: (id: number | null, draft: ProductDraft, stock: number) => number;
  deleteProduct: (id: number) => void;
  setPrice: (id: number, price: number) => void;
  setStock: (id: number, qty: number) => void;
  addCategory: (name: string, icon: string) => string | null;
  addSubcategory: (slug: string, name: string) => boolean; // false if the category already has it
  /** A product the server has just saved (from the ready list). */
  addSaved: (product: Product, qty: number) => void;
  reset: () => void;
};

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

// Sample opening stock, stable per product, with a few low and empty shelves to show.
// The live site has no samples: a product nobody counted has none.
export function defaultStock(id: number): number {
  if (!SAMPLE_DATA) return 0;
  if (id % 17 === 0) return 0;
  if (id % 11 === 0) return 3;
  return 8 + ((id * 37) % 52);
}

const empty = {
  edits: {},
  added: [],
  deleted: [],
  stock: {},
  extraCategories: [],
  extraSubcategories: {},
};

export const useCatalogAdmin = create<CatalogAdminState>()(
  persist(
    (set, get) => ({
      ...empty,
      saveProduct: (id, draft, qty) => {
        const now = Date.now();
        if (id === null) {
          const all = [...baseProducts, ...get().added];
          const newId = Math.max(1000, ...all.map((p) => p.id)) + 1;
          const product: Product = {
            id: newId,
            slug: `${slugify(draft.name)}-${slugify(draft.unit)}-${newId}`,
            group: `${slugify(draft.name)}-${newId}`,
            rating: 4.5,
            ratingCount: 0,
            tags: [],
            ...draft,
          };
          set((s) => ({ added: [...s.added, product], stock: { ...s.stock, [newId]: { qty, setAt: now } } }));
          pushProduct.add(product, qty);
          return newId;
        }
        set((s) => {
          const isAdded = s.added.some((p) => p.id === id);
          return {
            added: isAdded ? s.added.map((p) => (p.id === id ? { ...p, ...draft } : p)) : s.added,
            edits: isAdded ? s.edits : { ...s.edits, [id]: { ...s.edits[id], ...draft } },
            stock: { ...s.stock, [id]: { qty, setAt: now } },
          };
        });
        pushProduct.edit(id, { ...draft, stock: Math.max(0, qty) });
        return id;
      },
      addSaved: (product, qty) =>
        set((s) => ({
          added: [...s.added.filter((p) => p.id !== product.id), product],
          stock: { ...s.stock, [product.id]: { qty, setAt: Date.now() } },
        })),
      deleteProduct: (id) => {
        set((s) => ({
          added: s.added.filter((p) => p.id !== id),
          deleted: s.added.some((p) => p.id === id) ? s.deleted : [...new Set([...s.deleted, id])],
        }));
        pushProduct.remove(id);
      },
      setPrice: (id, price) => {
        set((s) => {
          if (s.added.some((p) => p.id === id))
            return { added: s.added.map((p) => (p.id === id ? { ...p, price } : p)) };
          return { edits: { ...s.edits, [id]: { ...s.edits[id], price } } };
        });
        pushProduct.edit(id, { price });
      },
      setStock: (id, qty) => {
        set((s) => ({ stock: { ...s.stock, [id]: { qty: Math.max(0, qty), setAt: Date.now() } } }));
        pushProduct.stock(id, Math.max(0, qty));
      },
      addCategory: (name, icon) => {
        const all = [...baseCategories, ...get().extraCategories];
        if (all.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase())) return null;
        // Names in Telugu (or only symbols) give no Latin slug: number them instead.
        let slug = slugify(name) || `category-${all.length + 1}`;
        while (all.some((c) => c.slug === slug)) slug += "-2";
        set((s) => ({ extraCategories: [...s.extraCategories, { slug, name, icon: icon || "🛒", subcategories: [] }] }));
        pushProduct.category(name, icon || "🛒");
        return slug;
      },
      addSubcategory: (slug, name) => {
        const s = get();
        const list = s.extraSubcategories[slug] ?? [];
        const base = [...baseCategories, ...s.extraCategories].find((c) => c.slug === slug)?.subcategories ?? [];
        if ([...base, ...list].some((x) => x.toLowerCase() === name.toLowerCase())) return false;
        set({ extraSubcategories: { ...s.extraSubcategories, [slug]: [...list, name] } });
        pushProduct.subcategory(slug, name);
        return true;
      },
      reset: () => {
        set(empty);
        pushProduct.resetAll();
      },
    }),
    {
      name: "kart-admin-catalog",
      partialize: ({ edits, added, deleted, stock, extraCategories, extraSubcategories }) => ({
        edits,
        added,
        deleted,
        stock,
        extraCategories,
        extraSubcategories,
      }),
      skipHydration: true, // loaded on the client by useCatalogHydrated()
    },
  ),
);

// Hand every change to the shop's catalogue (src/lib/api.ts), and count changes so
// shop screens can re-render with the edited prices and products.
let version = 0;
const versionListeners = new Set<() => void>();
useCatalogAdmin.subscribe((s) => {
  if (!done) return; // the first load is applied once it finishes, below
  setCatalogOverlay({ edits: s.edits, added: s.added, deleted: s.deleted });
  version++;
  versionListeners.forEach((l) => l());
});

/** How the last try to load the store's products from the server went. */
export const useCatalogPull = create<{ state: "loading" | "ok" | "failed" }>()(() => ({ state: "loading" }));

const PULL_MS = 60_000;
const RETRY_MS = 5_000;
async function keepPulling() {
  const ok = await pullCatalog().catch(() => false);
  useCatalogPull.setState({ state: ok ? "ok" : "failed" });
  setTimeout(() => void keepPulling(), ok ? PULL_MS : RETRY_MS);
}

// True once saved edits are loaded. Server and first client render see false, so markup matches.
let started = false;
let done = false;
const hydrationListeners = new Set<() => void>();
function subscribeHydration(cb: () => void) {
  hydrationListeners.add(cb);
  if (!started) {
    started = true;
    // The admin panel in another tab changed the catalogue: show it here too.
    window.addEventListener("storage", (e) => {
      if (e.key === "kart-admin-catalog") void useCatalogAdmin.persist.rehydrate();
    });
    Promise.resolve(useCatalogAdmin.persist.rehydrate())
      .catch(() => {})
      .finally(() => {
        done = true;
        const s = useCatalogAdmin.getState();
        setCatalogOverlay({ edits: s.edits, added: s.added, deleted: s.deleted });
        version++;
        hydrationListeners.forEach((l) => l());
        versionListeners.forEach((l) => l());
        // Then the store's latest changes and stock from the server (and every minute after).
        void keepPulling();
      });
  }
  return () => hydrationListeners.delete(cb);
}
export function useCatalogHydrated() {
  return useSyncExternalStore(subscribeHydration, () => done, () => false);
}

// 0 until the admin's edits are applied, then bumps on every change. Shop screens
// call this to re-render with edited prices, names and added or removed products.
function subscribeVersion(cb: () => void) {
  versionListeners.add(cb);
  const stop = subscribeHydration(() => {});
  return () => {
    versionListeners.delete(cb);
    stop();
  };
}
export function useCatalogVersion() {
  return useSyncExternalStore(subscribeVersion, () => version, () => 0);
}

// A product as the shop should show it now: the admin's edits applied, or null
// once removed. Before the edits load it is the product as given (server data).
export function useLiveProduct(p: Product): Product | null {
  const v = useCatalogVersion();
  if (!v) return p;
  return productById(p.id) ?? null;
}

/**
 * What a shopper should see where products go: "loading" until the store's list has come,
 * "empty" when the store has no products yet, "failed" when the list can't be loaded.
 */
export type ShopState = "loading" | "ready" | "empty" | "failed";
export function useShopState(): ShopState {
  const v = useCatalogVersion();
  const pulled = useCatalogPull((s) => s.state);
  if (SAMPLE_DATA || (v && allProducts().length)) return "ready";
  if (!v || pulled === "loading") return "loading";
  return pulled === "ok" ? "empty" : "failed";
}

// The shop's products in one category, with the admin's edits (client side).
export function useLiveCategoryProducts(slug: string, fallback: Product[]): Product[] {
  const v = useCatalogVersion();
  if (!v) return fallback;
  return allProducts().filter((p) => p.category === slug);
}

type CatalogData = Pick<CatalogAdminState, "edits" | "added" | "deleted" | "extraCategories" | "extraSubcategories">;

export function adminProducts(s: CatalogData): Product[] {
  const gone = new Set(s.deleted);
  return [
    ...baseCatalogue.filter((p) => !gone.has(p.id)).map((p) => (s.edits[p.id] ? { ...p, ...s.edits[p.id] } : p)),
    ...s.added,
  ];
}

export function adminCategories(s: CatalogData): Category[] {
  return [...baseCategories, ...s.extraCategories].map((c) => ({
    ...c,
    subcategories: [...c.subcategories, ...(s.extraSubcategories[c.slug] ?? [])],
  }));
}

// Units on the shelf now: last count minus what orders took since then.
export function availableStock(id: number, stock: Record<number, StockEntry>, orders: Order[]): number {
  const entry = stock[id] ?? { qty: defaultStock(id), setAt: 0 };
  let sold = 0;
  for (const o of orders) {
    if (o.cancelledAt || o.placedAt < entry.setAt) continue;
    for (const l of o.lines) if (l.productId === id) sold += l.qty;
  }
  return Math.max(0, entry.qty - sold);
}

// For the shop's ADD buttons: units left after the admin's count, or null until loaded
// (server render and first paint), so the shop never blocks a sale on missing data.
export function useShopStock(id: number): number | null {
  const ready = useCatalogHydrated();
  const entry = useCatalogAdmin((s) => s.stock[id]);
  const deleted = useCatalogAdmin((s) => s.deleted.includes(id));
  const orders = useOrders((s) => s.orders);
  const ordersReady = useOrdersHydrated();
  const shopItem = useShopItem(id);
  // A local shop's stock comes with its page. Other sizes of the dish in the cart use it up too.
  const others = useCart((s) => (isShopItem(id) ? Object.entries(s.items).reduce((n, [x, q]) => (Number(x) !== id && baseId(Number(x)) === baseId(id) ? n + q : n), 0) : 0));
  if (isShopItem(id)) return shopItem ? Math.max(0, ((productById(id) as { stock?: number } | undefined)?.stock ?? shopItem.stock) - others) : null;
  if (!ready || !ordersReady) return null;
  if (deleted) return 0;
  return availableStock(id, entry ? { [id]: entry } : {}, orders);
}

// Cart lines the store can't fill any more (sold out or fewer left), for checkout.
export function useStockIssues(items: Record<number, number>) {
  const ready = useCatalogHydrated();
  const ordersReady = useOrdersHydrated();
  const stock = useCatalogAdmin((s) => s.stock);
  const deleted = useCatalogAdmin((s) => s.deleted);
  const orders = useOrders((s) => s.orders);
  if (!ready || !ordersReady) return [];
  const units = (item: number) => Object.entries(items).reduce((n, [x, q]) => (baseId(Number(x)) === item ? n + q : n), 0);
  return Object.entries(items).flatMap(([id, qty]) => {
    const pid = Number(id);
    const p = productById(pid);
    const left = isShopItem(pid)
      ? ((p as { stock?: number } | undefined)?.stock ?? qty) // not loaded yet: the server checks it again
      : deleted.includes(pid)
        ? 0
        : availableStock(pid, stock, orders);
    if (isShopItem(pid) && left > 0 && units(baseId(pid)) > left) return [{ id: pid, name: p?.name ?? "An item", left }];
    return qty > left ? [{ id: pid, name: p?.name ?? "An item", left }] : [];
  });
}
