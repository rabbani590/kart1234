// Reads Meta's webhook and answers each message once, one at a time per customer.
import { getStore, type WaChat } from "../db";
import { isValidPhone } from "../otp";
import { newChat, reply, type Incoming } from "./bot";
import { isOurNumber, send, type Out, type Recipient } from "./client";
import { say } from "./text";

type Msg = {
  id?: string;
  from?: string;
  from_user_id?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  button?: { payload?: string; text?: string };
  interactive?: { button_reply?: { id?: string }; list_reply?: { id?: string } };
  location?: { latitude?: number; longitude?: number };
  contacts?: { origin?: string; phones?: { phone?: string; wa_id?: string }[] }[];
};
type Value = {
  metadata?: { phone_number_id?: string };
  contacts?: { wa_id?: string; user_id?: string; profile?: { name?: string } }[];
  messages?: Msg[];
  statuses?: { status?: string; errors?: unknown }[];
};

const LEASE_MS = 40_000;
const WAIT_MS = 20_000;
const TOO_OLD_MS = 3600_000; // Meta retries for days; don't act on a stale order
const MAX_PER_HOUR = 60;

/** 919876543210 -> 9876543210, or null when it isn't an Indian mobile. */
const indian = (waId = "") => {
  const m = waId.replace(/\D/g, "").match(/^91(\d{10})$/);
  return m && isValidPhone(m[1]) ? m[1] : null;
};

function parse(m: Msg): Incoming | null {
  const tap = m.interactive?.button_reply?.id ?? m.interactive?.list_reply?.id;
  if (tap) return { kind: "tap", id: tap };
  if (m.type === "text" && m.text?.body) return { kind: "text", text: m.text.body };
  if (m.type === "button" && m.button?.text) return { kind: "text", text: m.button.text };
  if (typeof m.location?.latitude === "number" && typeof m.location.longitude === "number") return { kind: "location", lat: m.location.latitude, lng: m.location.longitude };
  if (["audio", "image", "video", "document", "contacts"].includes(m.type ?? "")) return { kind: "other" };
  return null; // reactions, stickers, system notices: nothing to say
}

export async function handleWebhook(body: unknown) {
  const entries = (body as { entry?: { changes?: { field?: string; value?: Value }[] }[] })?.entry ?? [];
  for (const { field, value } of entries.flatMap((e) => e.changes ?? [])) {
    if (field !== "messages" || !value || !isOurNumber(value.metadata?.phone_number_id)) continue;
    for (const s of value.statuses ?? []) if (s.status === "failed") console.error("[whatsapp] a reply was not delivered:", JSON.stringify(s.errors));
    for (const m of value.messages ?? []) {
      const who = value.contacts?.find((c) => (m.from ? c.wa_id === m.from : c.user_id === m.from_user_id)) ?? value.contacts?.[0];
      await handleMessage(m, who?.profile?.name?.trim() ?? "");
    }
  }
}

async function handleMessage(m: Msg, name: string) {
  const sender = m.from || m.from_user_id;
  const msg = parse(m);
  if (!sender || !m.id || !msg) return;
  if (m.timestamp && Date.now() - Number(m.timestamp) * 1000 > TOO_OLD_MS) return;

  const to: Recipient = m.from ? { to: m.from } : { recipient: sender };
  const id = (m.from && indian(m.from)) || sender;
  const store = getStore();

  let lease = 0;
  let saved: WaChat | null = null;
  for (const start = Date.now(); ; ) {
    lease = Date.now() + LEASE_MS;
    const got = await store.claimChat(id, lease);
    if (got !== "busy") {
      saved = got.chat;
      break;
    }
    if (Date.now() - start > WAIT_MS) throw new Error("chat is busy"); // answered with an error, so Meta sends it again
    await new Promise((r) => setTimeout(r, 250));
  }

  const chat = saved ?? newChat();
  const now = Date.now();
  if (chat.seen.includes(m.id)) return store.saveChat(id, lease, chat, true);
  chat.seen = [...chat.seen, m.id].slice(-50);
  chat.hits = [...chat.hits.filter((t) => now - t < 3600_000), now].slice(-MAX_PER_HOUR - 1);
  if (chat.hits.length > MAX_PER_HOUR) return store.saveChat(id, lease, chat, true);
  // Marked as seen before anything happens, so a repeat can never place a second order.
  await store.saveChat(id, lease, chat, false);

  const before = structuredClone(chat);
  let state = chat;
  let out: Out[];
  try {
    out = await answer(chat, m, msg, name);
  } catch (e) {
    console.error("[whatsapp] could not handle a message", e);
    state = before;
    out = [{ text: say(chat.lang, "failed") }];
  }
  await store.saveChat(id, lease, state, false);
  for (const o of out) await send(to, o);
  await store.saveChat(id, lease, state, true);
}

async function answer(chat: WaChat, m: Msg, msg: Incoming, name: string): Promise<Out[]> {
  if (m.from) {
    const phone = indian(m.from);
    return phone ? reply(chat, phone, name, msg) : [{ text: say(chat.lang, "indiaOnly") }];
  }
  // WhatsApp usernames can hide the number. Only WhatsApp's own "share my number" answer is
  // trusted, because the number decides whose Pakkinti Basket account the order goes to.
  if (!chat.phone) {
    const shared = m.contacts?.find((c) => c.origin === "contact_request")?.phones?.[0]?.wa_id;
    if (!shared) return [{ text: say(chat.lang, "askContact"), askContact: true }];
    const phone = indian(shared);
    if (!phone) return [{ text: say(chat.lang, "indiaOnly") }];
    chat.phone = phone;
    return reply(chat, phone, name, { kind: "text", text: "hi" });
  }
  return reply(chat, chat.phone, name, msg);
}
