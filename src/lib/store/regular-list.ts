"use client";

// "My regular list": the groceries a family buys every month, saved once and
// turned into a cart in one tap. It works without logging in; once logged in,
// every change is also saved on the server so other devices have it.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { accountFetch } from "@/lib/account-fetch";
import { hydrationHook } from "@/lib/store/hydrate";
import { useUser } from "@/lib/store/user";

type Items = Record<number, number>; // productId -> quantity
type ServerList = { items: Items; updatedAt: number; lastAddedAt: number };

type RegularListState = {
  items: Items;
  updatedAt: number;
  lastAddedAt: number; // last time the list went into the cart, for the monthly nudge
  synced: boolean; // this phone's list has been joined with the account's
  dirty: boolean; // changed here, not saved on the server yet
  setQty: (id: number, qty: number) => void;
  replace: (items: Items) => void;
  merge: (items: Items) => void;
  markAdded: () => void;
  clear: () => void;
  load: () => Promise<void>;
  reset: () => void;
};

const clean = (items: Items): Items =>
  Object.fromEntries(Object.entries(items).filter(([, q]) => q > 0).map(([id, q]) => [Number(id), Math.min(99, q)]));

function mergeItems(a: Items, b: Items) {
  const items = { ...a };
  for (const [id, q] of Object.entries(b)) items[Number(id)] = Math.max(items[Number(id)] ?? 0, q);
  return clean(items);
}

let timer: ReturnType<typeof setTimeout> | undefined;

async function save() {
  const { items, dirty } = useRegularList.getState();
  if (!dirty || !useUser.getState().user) return;
  const r = await accountFetch<{ list: ServerList }>("/api/me/regular-list", { method: "PUT", body: { items } });
  // Changed again while saving: that change has its own save on the way.
  if (r.ok && useRegularList.getState().items === items) useRegularList.setState({ dirty: false, synced: true });
}

export const useRegularList = create<RegularListState>()(
  persist(
    (set, get) => {
      const change = (items: Items) => {
        set({ items: clean(items), updatedAt: Date.now(), dirty: true });
        clearTimeout(timer);
        timer = setTimeout(save, 600); // one save for a burst of taps
      };
      return {
        items: {},
        updatedAt: 0,
        lastAddedAt: 0,
        synced: false,
        dirty: false,
        setQty: (id, qty) => change({ ...get().items, [id]: qty }),
        replace: (items) => change(items),
        merge: (more) => change(mergeItems(get().items, more)),
        markAdded: () => {
          set({ lastAddedAt: Date.now() });
          if (useUser.getState().user) void accountFetch("/api/me/regular-list", { method: "PUT", body: { addedToCart: true } });
        },
        clear: () => change({}),
        load: async () => {
          const r = await accountFetch<{ list: ServerList }>("/api/me/regular-list");
          if (!r.ok) return;
          const mine = get();
          if (mine.synced && mine.dirty) return save();
          const { items, updatedAt, lastAddedAt } = r.data.list;
          if (!mine.synced && Object.keys(mine.items).length) {
            // First login with a list made on this phone: keep everything from both.
            set({ items: mergeItems(items, mine.items), lastAddedAt: Math.max(lastAddedAt, mine.lastAddedAt), dirty: true });
            return save();
          }
          set({ items: clean(items), updatedAt, lastAddedAt, synced: true, dirty: false });
        },
        reset: () => {
          clearTimeout(timer);
          set({ items: {}, updatedAt: 0, lastAddedAt: 0, synced: false, dirty: false });
        },
      };
    },
    { name: "kart-regular-list", skipHydration: true },
  ),
);

export const useRegularListHydrated = hydrationHook(useRegularList, "kart-regular-list");
