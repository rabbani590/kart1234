// Push messages to riders' phones: new orders to take, bag ready, cancelled.
import { after } from "next/server";
import { getStore, type OrderRecord } from "./db";
import { demoRidersAllowed } from "./demo-riders";
import { inLang } from "./notify";
import { sendPush, type PushMessage } from "./push";
import { deliversFor } from "./rider-orders";
import type { RiderRecord } from "./store/rider-types";
import { type AppNotification, type StoreStatus } from "./store/types";

type Text = Pick<AppNotification, "title" | "body" | "titleTe" | "bodyTe">;
type Kind = "new_order" | "assigned" | "bag_ready" | "cancelled";

const TEXT: Record<Kind, (id: string) => Text> = {
  new_order: (id) => ({ title: "New delivery", body: `Order #${id} needs a rider. Open the app to accept.`, titleTe: "కొత్త డెలివరీ", bodyTe: `ఆర్డర్ #${id} కు రైడర్ కావాలి. అంగీకరించడానికి యాప్ తెరవండి.` }),
  assigned: (id) => ({ title: "Delivery assigned to you", body: `The store gave you order #${id}.`, titleTe: "మీకు డెలివరీ ఇచ్చారు", bodyTe: `స్టోర్ మీకు ఆర్డర్ #${id} ఇచ్చింది.` }),
  bag_ready: (id) => ({ title: "Bag is ready", body: `Order #${id} is packed. Collect it from the store.`, titleTe: "బ్యాగ్ సిద్ధంగా ఉంది", bodyTe: `ఆర్డర్ #${id} ప్యాక్ అయింది. స్టోర్ నుండి తీసుకోండి.` }),
  cancelled: (id) => ({ title: "Order cancelled", body: `Order #${id} was cancelled. Don't deliver it.`, titleTe: "ఆర్డర్ రద్దు అయింది", bodyTe: `ఆర్డర్ #${id} రద్దు అయింది. డెలివరీ చేయవద్దు.` }),
};

const RING: Record<Kind, Pick<PushMessage, "channel" | "ttl">> = {
  new_order: { channel: "new_orders", ttl: 15 * 60 }, // someone else has it by then
  assigned: { channel: "new_orders" },
  bag_ready: { channel: "orders" },
  cancelled: { channel: "orders" },
};

async function push(riders: RiderRecord[], kind: Kind, orderId: string) {
  await Promise.all(
    riders.flatMap((r) =>
      r.devices.map(async (d) => {
        try {
          const sent = await sendPush({ ...d, userId: r.id, offers: false }, { ...inLang(TEXT[kind](orderId), d.lang), data: { kind: "rider", event: kind, orderId }, ...RING[kind] });
          if (sent === "gone") await getStore().changeRider(r.id, (x) => ({ ...x, devices: x.devices.filter((y) => y.token !== d.token) }));
        } catch (e) {
          console.warn("[push] rider message failed", e);
        }
      }),
    ),
  );
}

export function notifyRider(riderId: string, kind: Kind, orderId: string) {
  after(async () => {
    const r = await getStore().rider(riderId);
    if (r?.active) await push([r], kind, orderId);
  });
}

/** Call after the store changes an order. Sent after the response, so it never holds up the store. */
export async function notifyRiders(o: OrderRecord, status: StoreStatus) {
  const mine = o.dispatch?.riderId;
  if (mine) {
    if (status === "cancelled") notifyRider(mine, "cancelled", o.id);
    if (status === "packed") notifyRider(mine, "bag_ready", o.id);
  } else if (status === "packed" || (status === "accepted" && !o.repeat)) {
    after(async () => {
      try {
        const free = (await getStore().riders()).filter((r) => r.active && r.online && deliversFor(r, o) && (!r.demo || demoRidersAllowed()) && !o.passedBy?.includes(r.id));
        await push(free, "new_order", o.id);
      } catch (e) {
        console.warn("[push] rider message failed", e);
      }
    });
  }
}
