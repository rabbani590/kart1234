// Daily deliveries and tiffins: what can come every day, and the customer's own plans.
import { create } from "zustand";
import { api } from "./api";
import type { Product } from "./types";
import type { DayView } from "./website";

/** GET /api/repeats/options */
export type RepeatOptions = {
  firstDay: string;
  windows: string[];
  meals: { meal: "lunch" | "dinner"; window: string }[];
  daily: { id: number; name: string; unit: string; icon: string; price: number }[];
  tiffins: { shop: { id: string; name: string; logo: string; icon: string }; items: (Product & { tiffin?: string[] })[] }[];
};
export type Bill = { subtotal: number; delivery: number; fees: { label: string; amount: number }[]; total: number };
/** GET /api/me/repeats */
export type Repeat = {
  id: string;
  kind: "daily" | "tiffin";
  shop: { id: string; name: string } | null;
  lines: { productId: number; name: string; unit: string; icon: string; photo?: string; price: number; qty: number }[];
  weekdays: number[];
  window: string;
  from: string;
  until: string | null;
  ended: boolean;
  to: { text: string; name: string; phone: string };
  note: string;
  bill: Bill | null; // of one day at today's prices
  problem: string | null;
  pause: { from: string; until: string | null; why: string | null } | null;
  days: DayView[];
  past: DayView[];
  month: { delivered: number; paid: number };
};

type State = {
  options: RepeatOptions | null;
  list: Repeat[] | null; // null: not loaded
  error: string;
  loadOptions: (areaId: string | undefined) => Promise<void>;
  load: () => Promise<void>;
  put: (r: Repeat) => void;
  drop: (id: string) => void;
};

export const useRepeats = create<State>()((set) => ({
  options: null,
  list: null,
  error: "",
  loadOptions: async (areaId) => {
    const r = await api<RepeatOptions>(`/api/repeats/options${areaId ? `?areaId=${areaId}` : ""}`);
    set(r.ok ? { options: r.data, error: "" } : { error: r.error });
  },
  load: async () => {
    const r = await api<{ repeats: Repeat[] }>("/api/me/repeats");
    set(r.ok ? { list: r.data.repeats, error: "" } : { error: r.error });
  },
  put: (r) => set((s) => ({ list: s.list?.some((x) => x.id === r.id) ? s.list.map((x) => (x.id === r.id ? r : x)) : [r, ...(s.list ?? [])] })),
  drop: (id) => set((s) => ({ list: s.list?.filter((x) => x.id !== id) ?? null })),
}));
