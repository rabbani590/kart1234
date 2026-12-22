import { create } from "zustand";
import { api } from "./api";
import { useSession } from "./session";
import type { Order } from "./types";

type Orders = { orders: Order[] | null; error: string | null; load: () => Promise<void>; put: (o: Order) => void };

export const useOrders = create<Orders>()((set) => ({
  orders: null,
  error: null,
  load: async () => {
    const who = useSession.getState().user?.id;
    const r = await api<{ orders: Order[] }>("/api/orders?limit=50");
    if (who !== useSession.getState().user?.id) return;
    set(r.ok ? { orders: r.data.orders, error: null } : { error: r.error });
  },
  put: (o) => set((s) => ({ orders: s.orders ? (s.orders.some((x) => x.id === o.id) ? s.orders.map((x) => (x.id === o.id ? o : x)) : [o, ...s.orders]) : null })),
}));

// Another person's orders must never show after logging out or switching.
useSession.subscribe((s, was) => {
  if (s.user?.id !== was.user?.id) useOrders.setState({ orders: null, error: null });
});
