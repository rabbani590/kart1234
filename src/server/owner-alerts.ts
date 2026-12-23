// Push alerts to the store owner's phones: a new order, or a customer cancelling one.
// Phones are kept in the "owner_devices" document, because the devices table is for customers.
// Each phone belongs to one shop, and gets alerts for that shop's orders only.
import { after } from "next/server";
import { getStore, type OrderRecord } from "./db";
import { ApiError, str } from "./http";
import { liveVersion, type OwnerSession } from "./owner";
import { sendPush } from "./push";
import { clockIST, waitsForNeighbours } from "@/lib/together";
import { MAIN_STORE, storeIdOf, type Device } from "./store/types";

const KEY = "owner_devices";
const MAX_PHONES = 10; // per shop
// v: login it was added with; storeId left out on phones added before shops existed (main shop).
type OwnerDevice = Pick<Device, "token" | "platform" | "lang" | "updatedAt"> & { v: string; storeId?: string };

const load = async () => (await getStore().getDoc<OwnerDevice[]>(KEY)) ?? [];

export async function addOwnerDevice(body: Record<string, unknown>, owner: OwnerSession) {
  const token = str(body.token, "token", { max: 4096 });
  const platform = body.platform as Device["platform"];
  if (!["ios", "android", "web"].includes(platform)) throw new ApiError(400, "bad_field", "platform must be ios, android or web.");
  const lang = body.lang ?? "en";
  if (lang !== "en" && lang !== "te") throw new ApiError(400, "bad_field", "lang must be en or te.");
  const d: OwnerDevice = { token, platform, lang, updatedAt: Date.now(), v: owner.v, storeId: owner.storeId };
  await getStore().updateDoc<OwnerDevice[], void>(KEY, (cur) => {
    const others = (cur ?? []).filter((x) => x.token !== token);
    const mine = others.filter((x) => (x.storeId ?? MAIN_STORE) === owner.storeId).slice(0, MAX_PHONES - 1);
    return { value: [d, ...mine, ...others.filter((x) => (x.storeId ?? MAIN_STORE) !== owner.storeId)], result: undefined };
  });
  return { platform, lang };
}

export async function removeOwnerDevice(token: string) {
  await getStore().updateDoc<OwnerDevice[], void>(KEY, (cur) => ({ value: (cur ?? []).filter((d) => d.token !== token), result: undefined }));
}

function message(o: OrderRecord, event: "new" | "cancelled", te: boolean) {
  const items = o.lines.reduce((n, l) => n + l.qty, 0);
  if (event === "new" && waitsForNeighbours(o, Date.now())) {
    const at = clockIST(o.together!.closesAt);
    return te
      ? { title: `పొరుగువారితో ఆర్డర్ · ₹${o.total}`, body: `#${o.id}: ${at} తర్వాత ప్యాక్ చేయండి. పొరుగువారు ఇంకా చేరవచ్చు.` }
      : { title: `Order with neighbours · ₹${o.total}`, body: `#${o.id}: pack it after ${at}. Neighbours can still join.` };
  }
  if (event === "new") {
    return te
      ? { title: `కొత్త ఆర్డర్ · ₹${o.total}`, body: `#${o.id}: ${items} వస్తువులు, ${o.payment}` }
      : { title: `New order · ₹${o.total}`, body: `#${o.id}: ${items} ${items === 1 ? "item" : "items"}, ${o.payment}` };
  }
  return te
    ? { title: "ఆర్డర్ రద్దు అయింది", body: `కస్టమర్ ఆర్డర్ #${o.id} ను రద్దు చేశారు. ప్యాక్ చేయవద్దు.` }
    : { title: "Order cancelled", body: `The customer cancelled order #${o.id}. Don't pack it.` };
}

/** Sent after the response, and never throws: an order must not fail because of it. */
export function alertOwner(o: OrderRecord, event: "new" | "cancelled") {
  alertStore(storeIdOf(o), (te) => message(o, event, te), { orderId: o.id, event }, event === "new" && !waitsForNeighbours(o, Date.now()) ? "new_orders" : "orders");
}

/** The orders of tomorrow's repeating deliveries, in one message. */
export function alertPlanned(shopId: string, n: number, tomorrow: boolean) {
  alertStore(
    shopId,
    (te) =>
      te
        ? { title: tomorrow ? "రేపటి రోజువారీ డెలివరీలు" : "ఈరోజు రోజువారీ డెలివరీలు", body: `${n} ఆర్డర్లు వచ్చాయి. ఆర్డర్ల పేజీ చూడండి.` }
        : { title: `Daily deliveries for ${tomorrow ? "tomorrow" : "today"}`, body: `${n} ${n === 1 ? "order is" : "orders are"} in. Open Orders to see ${n === 1 ? "it" : "them"}.` },
    { event: "planned" },
    "orders",
  );
}

function alertStore(shopId: string, text: (te: boolean) => { title: string; body: string }, data: Record<string, string>, channel: "orders" | "new_orders") {
  after(async () => {
    try {
      const v = await liveVersion(shopId);
      const phones = (await load()).filter((d) => (d.storeId ?? MAIN_STORE) === shopId && d.v === v);
      await Promise.all(
        phones.map(async (d) => {
          const r = await sendPush({ ...d, userId: "owner", offers: false }, { ...text(d.lang === "te"), data: { kind: "owner_order", ...data }, channel });
          if (r === "gone") await removeOwnerDevice(d.token);
        }),
      );
    } catch (e) {
      console.warn("[push] owner alert failed", e);
    }
  });
}
