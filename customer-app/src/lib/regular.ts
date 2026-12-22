// "My regular list": what this customer buys every month. The server keeps it.
import { create } from "zustand";
import { api } from "./api";
import { useSession } from "./session";

type Items = Record<string, number>;
type Answer = { list: { items: Items } };

type Regular = {
  items: Items | null; // null: not loaded yet
  error: string;
  busy: boolean;
  load: () => Promise<void>;
  /** Answers true when it was saved. */
  save: (next: Items) => Promise<boolean>;
  markAdded: () => void;
};

const NONE = { items: null, error: "", busy: false };

export const useRegular = create<Regular>()((set, get) => ({
  ...NONE,
  load: async () => {
    const who = useSession.getState().user?.id;
    const r = await api<Answer>("/api/me/regular-list");
    if (who !== useSession.getState().user?.id) return;
    set(r.ok ? { items: r.data.list.items, error: "" } : { error: r.error });
  },
  save: async (next) => {
    const before = get().items;
    set({ items: next, busy: true });
    const r = await api<Answer>("/api/me/regular-list", { method: "PUT", body: { items: next } });
    set(r.ok ? { busy: false, error: "" } : { items: before, busy: false, error: r.error });
    return r.ok;
  },
  markAdded: () => void api("/api/me/regular-list", { method: "PUT", body: { addedToCart: true } }),
}));

useSession.subscribe((s, was) => {
  if (s.user?.id !== was.user?.id) useRegular.setState(NONE);
});
