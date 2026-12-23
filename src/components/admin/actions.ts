"use client";

// Order actions shared by the orders page, the dashboard and bulk buttons.
import { useOrders } from "@/lib/store/orders";
import { pushStatus } from "@/lib/store-sync";
import { waitsForNeighbours } from "@/lib/together";
import { isOpenStatus, storeStatusOf, STORE_STATUSES, useOrderStatus, type StoreStatus } from "@/lib/store/order-status";

const currentStatus = (orderId: string) => {
  const o = useOrders.getState().orders.find((x) => x.id === orderId);
  return o ? storeStatusOf(o, useOrderStatus.getState().entries, Date.now()) : null;
};

// Moves an order on and stamps its fulfilment, which the customer's tracking screen follows.
// Only moves forward: a stale button (a new-order card, a voice command) can't send an
// order that is already packed or out back to "accepted". Returns false if nothing changed.
export function advanceOrder(orderId: string, to: StoreStatus, staff: string): boolean {
  const from = currentStatus(orderId);
  const order = useOrders.getState().orders.find((x) => x.id === orderId);
  if (order && waitsForNeighbours(order, Date.now())) return false; // the server refuses it too
  if (!from || !isOpenStatus(from) || STORE_STATUSES.indexOf(to) <= STORE_STATUSES.indexOf(from)) return false;
  const now = Date.now();
  useOrders.getState().updateFulfilment(orderId, (f) => {
    const g = { ...f, packer: f.packer ?? staff };
    if (to === "picking" || to === "packed" || to === "out" || to === "delivered") g.startedAt ??= now;
    if (to === "packed" || to === "out" || to === "delivered") g.packedAt ??= now;
    if (to === "out" || to === "delivered") g.handedAt ??= now;
    if (to === "delivered") g.deliveredAt = now;
    return g;
  });
  useOrderStatus.getState().setStatus(orderId, to, staff);
  if (to === "accepted") pushStatus(orderId, "accepted"); // later steps are sent by updateFulfilment
  return true;
}

// The server sends the money back the way it was paid. Returns false if the order
// couldn't be cancelled (already out for delivery, delivered or cancelled).
export function cancelOrder(orderId: string, staff: string): boolean {
  const from = currentStatus(orderId);
  if (!from || !isOpenStatus(from) || from === "out") return false;
  const orders = useOrders.getState();
  // An order the store hasn't touched yet follows the customer's demo timer, which may
  // already call it delivered, and the orders store refuses to cancel a delivered order.
  // Hand it to the store first (as accepting does) so the cancel and refund go through.
  orders.updateFulfilment(orderId, (f) => f);
  orders.cancelOrder(orderId, "Cancelled by the store", "store");
  if (!useOrders.getState().orders.find((o) => o.id === orderId)?.cancelledAt) return false;
  useOrderStatus.getState().setStatus(orderId, "cancelled", staff);
  return true;
}

// A short two-note chime for new orders (no sound file needed).
let ctx: AudioContext | null = null;
export function playChime() {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    [880, 1318].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.25, t + i * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.35);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t + i * 0.18);
      osc.stop(t + i * 0.18 + 0.4);
    });
  } catch {
    // no audio on this device
  }
}
