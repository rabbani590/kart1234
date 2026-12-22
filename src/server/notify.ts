// Customer notifications: saved for the app's inbox (GET /api/me/notifications) and
// "pushed" to the customer's phones. Push is a dummy for now: it only writes to the log.
// To go live, send to Firebase Cloud Messaging / APNs in pushToDevices().
import { getStore, newId, type OrderRecord } from "./db";
import type { StoreStatus } from "./store/types";

const MESSAGES: Partial<Record<StoreStatus, (o: OrderRecord) => { title: string; body: string }>> = {
  new: (o) => ({ title: "Order placed", body: `We've got your order #${o.id}. The store will start packing it soon.` }),
  accepted: (o) => ({ title: "Order accepted", body: `The store accepted order #${o.id}.` }),
  picking: (o) => ({ title: "Packing your order", body: `Your items for order #${o.id} are being picked.` }),
  packed: (o) => ({ title: "Order packed", body: `Order #${o.id} is packed and waiting for the rider.` }),
  out: (o) => ({ title: "Out for delivery", body: `${o.rider.name} is on the way with order #${o.id}.` }),
  delivered: (o) => ({ title: "Delivered", body: `Order #${o.id} was delivered. Enjoy!` }),
  cancelled: (o) => ({
    title: "Order cancelled",
    body: o.cancel?.refund ? `Order #${o.id} was cancelled. ₹${o.cancel.refund} is back in your Kart wallet.` : `Order #${o.id} was cancelled.`,
  }),
};

async function pushToDevices(userId: string, title: string, body: string, data: Record<string, string>) {
  const devices = await getStore().devicesOf(userId);
  for (const d of devices) console.info(`[push:dummy] ${d.platform} ${d.token.slice(0, 12)}…: ${title} - ${body}`, data);
}

export async function notifyOrder(o: OrderRecord, status: StoreStatus) {
  const m = MESSAGES[status]?.(o);
  if (!m) return;
  try {
    await getStore().addNotification({ id: newId("ntf"), userId: o.userId, at: Date.now(), ...m, orderId: o.id, read: false });
    await pushToDevices(o.userId, m.title, m.body, { orderId: o.id, status });
  } catch (e) {
    console.warn("[kart] notification failed", e); // never fail the order because of a notification
  }
}
