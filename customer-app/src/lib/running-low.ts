// "Running low?": things this customer buys regularly that may finish soon. The server works it out from their own orders.
import { create } from "zustand";
import { api } from "./api";
import { useSession } from "./session";
import { useShop } from "./shop";
import type { Product } from "./types";

export type LowItem = { key: string; name: string; icon: string | null; product: Product | null; qty: number; everyDays: number; lastAt: number; dueAt: number };
type Answer = { on: boolean; alerts: boolean; items: LowItem[]; next: LowItem[]; never: { key: string; name: string }[]; learning: boolean; started: boolean };

type RunningLow = {
  data: Answer | null;
  error: string;
  /** Loads the list; with a change ({ later: key }, { on: false }) it saves that first. Answers true when it worked. */
  load: (change?: object) => Promise<boolean>;
};

export const useRunningLow = create<RunningLow>()((set) => ({
  data: null,
  error: "",
  load: async (change) => {
    const who = useSession.getState().user?.id;
    const r = await api<Answer>(`/api/me/running-low?areaId=${useShop.getState().areaId ?? ""}`, change ? { method: "PATCH", body: change } : {});
    if (who !== useSession.getState().user?.id) return false;
    set(r.ok ? { data: r.data, error: "" } : { error: r.error });
    return r.ok;
  },
}));

useSession.subscribe((s, was) => {
  if (s.user?.id !== was.user?.id) useRunningLow.setState({ data: null, error: "" });
});
