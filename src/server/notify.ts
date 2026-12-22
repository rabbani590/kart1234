// Customer notifications: saved for the app's inbox (GET /api/me/notifications) and
// pushed to the customer's phones (push.ts), in English or Telugu per device.
import { after } from "next/server";
import { ApiError, str } from "./http";
import { getStore, newId, type OrderRecord, type UserRecord } from "./db";
import { sendPush } from "./push";
import type { AppNotification, Device, Lang, StoreStatus } from "./store/types";

type Text = Pick<AppNotification, "title" | "body" | "titleTe" | "bodyTe">;

const MESSAGES: Record<StoreStatus, (o: OrderRecord) => Text> = {
  new: (o) => ({
    title: "Order placed",
    body: `We've got your order #${o.id}. The store will start packing it soon.`,
    titleTe: "ఆర్డర్ చేశారు",
    bodyTe: `మీ ఆర్డర్ #${o.id} మాకు అందింది. స్టోర్ త్వరలో ప్యాకింగ్ మొదలుపెడుతుంది.`,
  }),
  accepted: (o) => ({
    title: "Order accepted",
    body: `The store accepted order #${o.id}.`,
    titleTe: "ఆర్డర్ అంగీకరించారు",
    bodyTe: `స్టోర్ మీ ఆర్డర్ #${o.id} ను అంగీకరించింది.`,
  }),
  picking: (o) => ({
    title: "Packing your order",
    body: `Your items for order #${o.id} are being picked.`,
    titleTe: "మీ ఆర్డర్ ప్యాక్ అవుతోంది",
    bodyTe: `ఆర్డర్ #${o.id} లోని వస్తువులను సిద్ధం చేస్తున్నారు.`,
  }),
  packed: (o) => ({
    title: "Order packed",
    body: `Order #${o.id} is packed and waiting for the rider.`,
    titleTe: "ఆర్డర్ ప్యాక్ అయింది",
    bodyTe: `ఆర్డర్ #${o.id} ప్యాక్ అయింది, రైడర్ కోసం వేచి ఉంది.`,
  }),
  out: (o) => ({
    title: "Out for delivery",
    body: `${o.rider.name} is on the way with order #${o.id}.`,
    titleTe: "డెలివరీకి బయలుదేరింది",
    bodyTe: `${o.rider.name} మీ ఆర్డర్ #${o.id} తో వస్తున్నారు.`,
  }),
  delivered: (o) => ({
    title: "Delivered",
    body: `Order #${o.id} was delivered. Enjoy!`,
    titleTe: "డెలివరీ అయింది",
    bodyTe: `ఆర్డర్ #${o.id} డెలివరీ అయింది. ధన్యవాదాలు!`,
  }),
  cancelled: (o) => {
    const refund = o.cancel?.refund;
    return {
      title: "Order cancelled",
      body: `Order #${o.id} was cancelled.${refund ? ` ₹${refund} is back in your Kart wallet.` : ""}`,
      titleTe: "ఆర్డర్ రద్దు అయింది",
      bodyTe: `ఆర్డర్ #${o.id} రద్దు అయింది.${refund ? ` ₹${refund} మీ Kart వాలెట్‌కు తిరిగి వచ్చింది.` : ""}`,
    };
  },
};

const inLang = (n: Text, lang: Lang) => ({
  title: (lang === "te" && n.titleTe) || n.title,
  body: (lang === "te" && n.bodyTe) || n.body,
});

async function pushToDevices(n: AppNotification, data: Record<string, string>) {
  const devices = await getStore().devicesOf(n.userId);
  await Promise.all(
    devices.map(async (d) => {
      try {
        const result = await sendPush(d, { ...inLang(n, d.lang), data: { ...data, kind: n.kind, notificationId: n.id }, channel: "orders" });
        if (result === "gone") await getStore().removeDevice(d.userId, d.token);
      } catch (e) {
        console.warn("[push] failed", e);
      }
    }),
  );
}

/** Tells the customer about their order. Never throws: an order must not fail because of it. */
export async function notifyOrder(o: OrderRecord, status: StoreStatus) {
  try {
    const n: AppNotification = { id: newId("ntf"), userId: o.userId, at: Date.now(), kind: "order", ...MESSAGES[status](o), orderId: o.id, read: false };
    await getStore().addNotification(n);
    after(() => pushToDevices(n, { orderId: o.id, status })); // once the response is sent
  } catch (e) {
    console.warn("[kart] notification failed", e);
  }
}

// ---------- The app's inbox ----------

export const parseLang = (v: unknown): Lang => {
  if (v === undefined || v === null || v === "" || v === "en") return "en";
  if (v === "te") return "te";
  throw new ApiError(400, "bad_field", "lang must be en or te.");
};

export async function listNotifications(user: UserRecord, q: { limit: number; before?: number; lang: Lang }) {
  const store = getStore();
  const [list, unread] = await Promise.all([store.notifications(user.id, q.limit, q.before), store.unreadCount(user.id)]);
  return {
    unread,
    notifications: list.map((n) => ({ id: n.id, kind: n.kind, at: n.at, ...inLang(n, q.lang), orderId: n.orderId ?? null, read: n.read })),
    nextBefore: list.length === q.limit ? list[list.length - 1].at : null,
  };
}

export async function markNotificationsRead(user: UserRecord, body: Record<string, unknown>) {
  const { ids } = body;
  const all = body.all === true;
  if (!all && !(Array.isArray(ids) && ids.length > 0 && ids.length <= 200 && ids.every((x) => typeof x === "string"))) {
    throw new ApiError(400, "bad_field", "Send all: true, or ids with 1 to 200 notification ids.");
  }
  await getStore().markRead(user.id, all ? "all" : (ids as string[]));
  return { unread: await getStore().unreadCount(user.id) };
}

// ---------- Phones ----------

const PLATFORMS: Device["platform"][] = ["ios", "android", "web"];

/** Saves (or refreshes) this phone. A token belongs to whoever logged in on the phone last. */
export async function registerDevice(user: UserRecord, body: Record<string, unknown>) {
  const token = str(body.token, "token", { max: 4096 });
  const platform = body.platform as Device["platform"];
  if (!PLATFORMS.includes(platform)) throw new ApiError(400, "bad_field", `platform must be one of: ${PLATFORMS.join(", ")}.`);
  const appVersion = str(body.appVersion, "appVersion", { max: 20, required: false });
  const d: Device = {
    token,
    userId: user.id,
    platform,
    lang: parseLang(body.lang),
    offers: body.offers === true,
    ...(appVersion ? { appVersion } : {}),
    updatedAt: Date.now(),
  };
  await getStore().saveDevice(d);
  return { platform: d.platform, lang: d.lang, offers: d.offers, appVersion: d.appVersion ?? null, updatedAt: d.updatedAt };
}
