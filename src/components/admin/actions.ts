"use client";

// Order actions shared by the orders page, the dashboard and bulk buttons.
import { useOrders } from "@/lib/store/orders";
import { useOrderStatus, type StoreStatus } from "@/lib/store/order-status";

// Moves an order on and stamps its fulfilment, which the customer's tracking screen follows.
export function advanceOrder(orderId: string, to: StoreStatus, staff: string) {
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
}

export function cancelOrder(orderId: string, staff: string) {
  // Refunds an online payment to the customer's Kart wallet.
  useOrders.getState().cancelOrder(orderId, "Cancelled by the store", "store");
  useOrderStatus.getState().setStatus(orderId, "cancelled", staff);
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
