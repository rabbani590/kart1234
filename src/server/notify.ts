// Customer notifications: saved for the app's inbox (GET /api/me/notifications) and
// pushed to the customer's phones (push.ts), in English or Telugu per device.
import { after } from "next/server";
import { ApiError, str } from "./http";
import { getStore, newId, type OrderRecord, type UserRecord } from "./db";
import { rewardFor } from "./referrals";
import { pushMode, sendPush } from "./push";
import { te } from "@/lib/i18n/te";
import { clockIST, waitsForNeighbours } from "@/lib/together";
import type { AppNotification, Device, Lang, StoreStatus } from "./store/types";

type Text = Pick<AppNotification, "title" | "body" | "titleTe" | "bodyTe">;

// An order the customer collects is ready at the store, not waiting for a rider.
const PICKUP: Partial<typeof MESSAGES> = {
  packed: (o) => ({
    title: "Ready to collect",
    body: `Order #${o.id} is ready at ${o.pickup!.name}, ${o.pickup!.address}. Show this code: ${o.deliveryCode}.`,
    titleTe: "తీసుకెళ్ళడానికి సిద్ధం",
    bodyTe: `ఆర్డర్ #${o.id} సిద్ధంగా ఉంది: ${o.pickup!.name}, ${o.pickup!.address}. ఈ కోడ్ చూపించండి: ${o.deliveryCode}.`,
  }),
  delivered: (o) => ({
    title: "Order collected",
    body: `You collected order #${o.id}. Thank you!`,
    titleTe: "ఆర్డర్ తీసుకున్నారు",
    bodyTe: `మీరు ఆర్డర్ #${o.id} తీసుకున్నారు. ధన్యవాదాలు!`,
  }),
};

const MESSAGES: Record<StoreStatus, (o: OrderRecord) => Text> = {
  new: (o) => waitsForNeighbours(o, Date.now()) ? {
    title: "Order placed with neighbours",
    body: `We've got your order #${o.id}. We pack it at ${clockIST(o.together!.closesAt)}, when neighbours can't join any more.`,
    titleTe: "పొరుగువారితో కలిసి ఆర్డర్ చేశారు",
    bodyTe: `మీ ఆర్డర్ #${o.id} మాకు అందింది. పొరుగువారు చేరే సమయం ${clockIST(o.together!.closesAt)} కి ముగుస్తుంది, అప్పుడు ప్యాక్ చేస్తాము.`,
  } : ({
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
    body: `${o.rider.name || "Your rider"} is on the way with order #${o.id}.${o.deliveryCode ? ` Your delivery code is ${o.deliveryCode}. Tell it to the rider at the door.` : ""}`,
    titleTe: "డెలివరీకి బయలుదేరింది",
    bodyTe: `${o.rider.name || "మా రైడర్"} మీ ఆర్డర్ #${o.id} తో వస్తున్నారు.${o.deliveryCode ? ` మీ డెలివరీ కోడ్ ${o.deliveryCode}. రైడర్ వచ్చినప్పుడు చెప్పండి.` : ""}`,
  }),
  delivered: (o) => ({
    title: "Delivered",
    body: `Order #${o.id} was delivered. Enjoy!`,
    titleTe: "డెలివరీ అయింది",
    bodyTe: `ఆర్డర్ #${o.id} డెలివరీ అయింది. ధన్యవాదాలు!`,
  }),
  cancelled: (o) => {
    const refund = o.cancel?.refund;
    const bank = o.cancel?.refundTo === "source";
    return {
      title: "Order cancelled",
      body: `Order #${o.id} was cancelled.${!refund ? "" : bank ? ` ₹${refund} is going back to the account you paid from. Banks take up to 10 working days.` : ` ₹${refund} is back in your Pakkinti wallet.`}`,
      titleTe: "ఆర్డర్ రద్దు అయింది",
      bodyTe: `ఆర్డర్ #${o.id} రద్దు అయింది.${!refund ? "" : bank ? ` ₹${refund} మీరు చెల్లించిన ఖాతాకు తిరిగి వస్తుంది. దీనికి 10 పని దినాల వరకు పట్టవచ్చు.` : ` ₹${refund} మీ పక్కింటి వాలెట్‌కు తిరిగి వచ్చింది.`}`,
    };
  },
};

export const inLang = (n: Text, lang: Lang) => ({
  title: (lang === "te" && n.titleTe) || n.title,
  body: (lang === "te" && n.bodyTe) || n.body,
});

const BATCH = 20; // messages sent to Firebase at the same time

async function pushAll(devices: Device[], n: Text, data: Record<string, string>, channel: "orders" | "offers") {
  for (let i = 0; i < devices.length; i += BATCH) {
    await Promise.all(
      devices.slice(i, i + BATCH).map(async (d) => {
        try {
          if ((await sendPush(d, { ...inLang(n, d.lang), data, channel })) === "gone") await getStore().removeDevice(d.userId, d.token);
        } catch (e) {
          console.warn("[push] failed", e);
        }
      }),
    );
  }
}

/** The bank refused a refund, so the money is in the wallet instead. Never throws. */
export async function notifyRefundToWallet(o: OrderRecord, amount: number) {
  try {
    const n: AppNotification = {
      id: newId("ntf"), userId: o.userId, at: Date.now(), kind: "order", orderId: o.id, read: false,
      title: "Refund in your Pakkinti wallet",
      body: `Your bank could not take the ₹${amount} refund for order #${o.id}, so it is in your Pakkinti wallet.`,
      titleTe: "రీఫండ్ మీ పక్కింటి వాలెట్‌లో ఉంది",
      bodyTe: `ఆర్డర్ #${o.id} రీఫండ్ ₹${amount} మీ బ్యాంకుకు చేరలేదు, కాబట్టి అది మీ పక్కింటి వాలెట్‌లో జమ అయింది.`,
    };
    await getStore().addNotification(n);
    after(async () => pushAll(await getStore().devicesOf(o.userId), n, { kind: "order", orderId: o.id, notificationId: n.id }, "orders"));
  } catch (e) {
    console.warn("[pakkinti-basket] refund notification failed", e);
  }
}

/** The shared order closed: how many homes, and what each saved. Never throws. */
export async function notifyTogether(o: OrderRecord) {
  try {
    const { homes = 1, back = 0 } = o.together ?? {};
    const bank = !!o.paymentId;
    const n: AppNotification = {
      id: newId("ntf"), userId: o.userId, at: Date.now(), kind: "order", orderId: o.id, read: false,
      title: `${homes} homes are sharing the delivery`,
      body: `The store packs order #${o.id} now.${!back ? "" : !o.paid ? ` Your bill is ₹${back} less: ₹${o.total}.` : bank ? ` ₹${back} is going back to the account you paid from. Banks take up to 10 working days.` : ` ₹${back} is back in your Pakkinti wallet.`}`,
      titleTe: `${homes} ఇళ్లు డెలివరీని పంచుకుంటున్నాయి`,
      bodyTe: `స్టోర్ ఇప్పుడు ఆర్డర్ #${o.id} ప్యాక్ చేస్తుంది.${!back ? "" : !o.paid ? ` మీ బిల్లు ₹${back} తగ్గింది: ₹${o.total}.` : bank ? ` ₹${back} మీరు చెల్లించిన ఖాతాకు తిరిగి వస్తుంది. దీనికి 10 పని దినాల వరకు పట్టవచ్చు.` : ` ₹${back} మీ పక్కింటి వాలెట్‌కు తిరిగి వచ్చింది.`}`,
    };
    await getStore().addNotification(n);
    after(async () => pushAll(await getStore().devicesOf(o.userId), n, { kind: "order", orderId: o.id, notificationId: n.id }, "orders"));
  } catch (e) {
    console.warn("[pakkinti-basket] notification failed", e);
  }
}

/** Tells the customer about their order. Never throws: an order must not fail because of it. */
export async function notifyOrder(o: OrderRecord, status: StoreStatus) {
  // Someone with milk every morning isn't told about each step; repeats.ts tells them what is coming.
  if (o.repeat && ["new", "accepted", "picking", "packed"].includes(status)) return;
  try {
    const n: AppNotification = { id: newId("ntf"), userId: o.userId, at: Date.now(), kind: "order", ...((o.pickup && PICKUP[status]) || MESSAGES[status])(o), orderId: o.id, read: false };
    await getStore().addNotification(n);
    // Phones are messaged once the response is sent, so the customer doesn't wait for Firebase.
    after(async () => pushAll(await getStore().devicesOf(o.userId), n, { kind: "order", orderId: o.id, status, notificationId: n.id }, "orders"));
  } catch (e) {
    console.warn("[pakkinti-basket] notification failed", e);
  }
  // Every way of delivering an order (rider, store, admin) comes through here.
  if (status === "delivered") after(async () => (await import("./receipt-email")).emailDeliveredReceipt(o)); // loaded only now: it brings the PDF maker
  if (status === "delivered") await rewardFor(o).catch((e) => console.error(`[referrals] reward for #${o.id} failed`, e));
}

/** What a repeating delivery will bring, or why it won't come. Never throws. */
export async function notifyRepeat(userId: string, text: Text, orderId?: string) {
  try {
    const n: AppNotification = { id: newId("ntf"), userId, at: Date.now(), kind: "order", ...text, ...(orderId ? { orderId } : {}), read: false };
    await getStore().addNotification(n);
    after(async () => pushAll(await getStore().devicesOf(userId), n, { kind: "order", ...(orderId ? { orderId } : {}), notificationId: n.id }, "orders"));
  } catch (e) {
    console.warn("[pakkinti-basket] notification failed", e);
  }
}

/** Office group lunch: their dish was ordered by someone else, and what they pay that person. */
export const notifyLunch = (userId: string, o: OrderRecord, by: string, pay: number) =>
  notifyRepeat(userId, {
    title: "Your lunch is ordered",
    body: `${by || "Your colleague"} ordered from ${o.shop?.name ?? "the restaurant"}. Your part is ₹${pay}. Give it to ${by || "them"}.`,
    titleTe: "మీ లంచ్ ఆర్డర్ అయింది",
    bodyTe: `${by || "మీ సహోద్యోగి"} ${o.shop?.name ?? "రెస్టారెంట్"} నుండి ఆర్డర్ చేశారు. మీ వాటా ₹${pay}. ఆ డబ్బు ${by ? `${by} గారికి` : "వారికి"} ఇవ్వండి.`,
  });

/** Tells the customer their complaint was answered. Never throws. */
export async function notifyComplaint(userId: string, complaintId: string, answer: string) {
  try {
    const short = answer.length > 160 ? `${answer.slice(0, 157)}...` : answer;
    const text: Text = { title: "Pakkinti Basket replied to you", body: short, titleTe: "పక్కింటి బాస్కెట్ మీకు సమాధానం ఇచ్చింది", bodyTe: short };
    const n: AppNotification = { id: newId("ntf"), userId, at: Date.now(), kind: "help", ...text, complaintId, read: false };
    await getStore().addNotification(n);
    after(async () => pushAll(await getStore().devicesOf(userId), n, { kind: "help", complaintId, notificationId: n.id }, "orders"));
  } catch (e) {
    console.warn("[pakkinti-basket] notification failed", e);
  }
}

/** "Running low?" message, for customers who asked for it. `names` may leave some items out; `count` is how many there are. */
export async function notifyRunningLow(userId: string, names: string[], count: number) {
  const shown = names.slice(0, 3);
  const more = count - shown.length;
  const list = (lang: Lang) => shown.map((n) => (lang === "te" ? (te[n] ?? n) : n)).join(", ");
  const n: AppNotification = {
    id: newId("ntf"), userId, at: Date.now(), kind: "reminder", read: false,
    title: "Running low?",
    body: shown.length ? `${list("en")}${more ? ` and ${more} more` : ""} may finish soon. Tap to order again.` : "Some things you buy regularly may finish soon. Tap to order again.",
    titleTe: "సరుకులు అయిపోతున్నాయా?",
    bodyTe: shown.length ? `${list("te")}${more ? `, ఇంకా ${more} వస్తువులు` : ""} త్వరలో అయిపోవచ్చు. మళ్లీ ఆర్డర్ చేయడానికి నొక్కండి.` : "మీరు తరచూ కొనే కొన్ని వస్తువులు త్వరలో అయిపోవచ్చు. మళ్లీ ఆర్డర్ చేయడానికి నొక్కండి.",
  };
  await getStore().addNotification(n);
  await pushAll(await getStore().devicesOf(userId), n, { kind: "reminder", notificationId: n.id }, "offers");
}

/** Store admin's offer: every customer's inbox, and the phones that agreed to offers. */
export async function sendOffer(body: Record<string, unknown>) {
  const text = offerText(body);
  const customers = await getStore().addNotificationToAll({ ...text, at: Date.now(), kind: "offer" });
  const devices = await getStore().offerDevices();
  after(() => pushAll(devices, text, { kind: "offer" }, "offers"));
  return { customers, devices: devices.length, push: pushMode() };
}

/** Checks a message the admin typed. */
export function offerText(body: Record<string, unknown>): Text {
  const titleTe = str(body.titleTe, "titleTe", { max: 80, required: false });
  const bodyTe = str(body.bodyTe, "bodyTe", { max: 300, required: false });
  return {
    title: str(body.title, "title", { max: 80 }),
    body: str(body.body, "body", { max: 300 }),
    ...(titleTe ? { titleTe } : {}),
    ...(bodyTe ? { bodyTe } : {}),
  };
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
    notifications: list.map((n) => ({ id: n.id, kind: n.kind, at: n.at, ...inLang(n, q.lang), orderId: n.orderId ?? null, complaintId: n.complaintId ?? null, read: n.read })),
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
