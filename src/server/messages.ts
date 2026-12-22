// The admin's messages to every customer. The admin checks a preview first and then confirms
// the number of customers it showed; each message can be sent only once. What was sent is kept
// in the "messages" document.
import { currentActor } from "./actor";
import { getStore } from "./db";
import { ApiError, str } from "./http";
import { offerText, sendOffer } from "./notify";
import { pushMode } from "./push";

type Sent = { key: string; at: number; by: string; title: string; body: string; titleTe?: string; bodyTe?: string; customers: number; phones: number; state: "sending" | "sent" | "failed" };
const DOC = "messages";
const KEEP = 100;

async function audience() {
  const store = getStore();
  const [{ total }, devices] = await Promise.all([store.listUsers({ limit: 1, offset: 0 }), store.offerDevices()]);
  return { customers: total, phones: devices.length, push: pushMode() };
}

export async function messagesView() {
  const sent = (await getStore().getDoc<Sent[]>(DOC)) ?? [];
  return { audience: await audience(), sent: sent.map(({ key: _key, ...m }) => (void _key, m)) };
}

/** Checks the text and says who would get it. Sends nothing. */
export async function previewMessage(body: Record<string, unknown>) {
  return { message: offerText(body), audience: await audience() };
}

/** `customers` is the number the admin saw and confirmed; `key` is made once per message by the page. */
export async function sendMessage(body: Record<string, unknown>) {
  const text = offerText(body);
  const key = str(body.key, "key", { max: 60 });
  const now = await audience();
  if (body.customers !== now.customers) throw new ApiError(409, "audience_changed", `This would now go to ${now.customers} customers. Please check and confirm again.`, { audience: now });
  if (!now.customers) throw new ApiError(409, "no_customers", "There are no customers to send to yet.");
  await getStore().updateDoc<Sent[], void>(DOC, (cur) => {
    const list = cur ?? [];
    if (list.some((m) => m.key === key)) throw new ApiError(409, "already_sent", "This message was already sent.");
    return { value: [{ key, at: Date.now(), by: currentActor().name, ...text, customers: now.customers, phones: now.phones, state: "sending" as const }, ...list].slice(0, KEEP), result: undefined };
  });
  const settle = (patch: Partial<Sent>) => getStore().updateDoc<Sent[], void>(DOC, (cur) => ({ value: (cur ?? []).map((m) => (m.key === key ? { ...m, ...patch } : m)), result: undefined }));
  try {
    const r = await sendOffer(text);
    await settle({ state: "sent", customers: r.customers, phones: r.devices });
    return r;
  } catch (e) {
    await settle({ state: "failed" }).catch(() => {});
    throw e;
  }
}
