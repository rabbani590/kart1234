"use client";

// Keeps this browser in step with the server: who is logged in, and their orders.
import { apiFetch } from "@/lib/backend";
import { fetchMe } from "@/lib/auth";
import type { Order } from "@/lib/orders";
import { useOrders } from "@/lib/store/orders";
import { useUser } from "@/lib/store/user";

let running: Promise<void> | null = null;

export function syncSession() {
  running ??= run().finally(() => (running = null));
  return running;
}

async function run() {
  const me = await fetchMe();
  if (me === undefined) return; // offline: keep what we have
  const local = useUser.getState().user;
  if (!me) {
    // Logged in on this device from before the backend, or the session ran out.
    if (local) useUser.getState().forget();
    return;
  }
  if (!local || local.phone !== me.phone) useUser.getState().login({ phone: me.phone, name: me.name ?? undefined });
  else if (me.name && me.name !== local.name) useUser.setState({ user: { ...local, name: me.name } });

  const r = await apiFetch<{ orders: Order[] }>("/api/orders?limit=100");
  if (r.ok) useOrders.getState().mergeServerOrders(r.data.orders);
}
