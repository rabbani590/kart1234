// Talks to Meta's WhatsApp Cloud API. Needs WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID.
import { createHmac } from "node:crypto";
import { sameText } from "../crypto";

const env = {
  token: () => process.env.WHATSAPP_TOKEN || "",
  phoneId: () => process.env.WHATSAPP_PHONE_NUMBER_ID || "",
  appSecret: () => process.env.WHATSAPP_APP_SECRET || "",
  verifyToken: () => process.env.WHATSAPP_VERIFY_TOKEN || "",
  // Only the tests change this, to catch the replies instead of sending them.
  api: () => process.env.WHATSAPP_API_BASE || "https://graph.facebook.com",
  version: () => process.env.WHATSAPP_API_VERSION || "v26.0",
};

export const whatsappReady = () => !!(env.token() && env.phoneId() && env.appSecret());
export const isOurNumber = (phoneNumberId: unknown) => phoneNumberId === env.phoneId();

export function verifyTokenOk(token: string | null) {
  return !!env.verifyToken() && !!token && sameText(token, env.verifyToken());
}

/** Meta signs every webhook with the app secret; anything else is refused. */
export function signatureOk(rawBody: string, header: string | null) {
  if (!header) return false;
  return sameText(header, "sha256=" + createHmac("sha256", env.appSecret()).update(rawBody, "utf8").digest("hex"));
}

export type Choice = { id: string; title: string; description?: string };
export type Out = {
  text: string;
  buttons?: Choice[]; // up to 3
  list?: { button: string; title: string; rows: Choice[] }; // up to 10 rows
  askContact?: boolean; // "share your phone number" button
};

/** A phone number (919876543210) or, when WhatsApp hides it, the customer's business-scoped id (IN.123…). */
export type Recipient = { to: string } | { recipient: string };

// WhatsApp's limits, in characters.
const cut = (s: string, max: number) => ([...s].length > max ? [...s].slice(0, max - 1).join("") + "…" : s);
const row = (c: Choice) => ({ id: c.id, title: cut(c.title, 24), ...(c.description ? { description: cut(c.description, 72) } : {}) });

function payload(m: Out) {
  const text = cut(m.text, 4000);
  if (m.askContact) return { type: "interactive", interactive: { type: "request_contact_info", body: { text }, action: { name: "request_contact_info" } } };
  // Messages with buttons may only be 1024 long; long bills show the same choices as a list.
  if (m.buttons?.length && text.length <= 1024) {
    return {
      type: "interactive",
      interactive: {
        type: "button",
        body: { text },
        action: { buttons: m.buttons.map((b) => ({ type: "reply", reply: { id: b.id, title: cut(b.title, 20) } })) },
      },
    };
  }
  const list = m.list ?? (m.buttons?.length ? { button: "Choose / ఎంచుకోండి", title: "Pakkinti Basket", rows: m.buttons } : null);
  if (list) {
    return {
      type: "interactive",
      interactive: { type: "list", body: { text }, action: { button: cut(list.button, 20), sections: [{ title: cut(list.title, 24), rows: list.rows.slice(0, 10).map(row) }] } },
    };
  }
  return { type: "text", text: { body: text, preview_url: false } };
}

export async function send(to: Recipient, m: Out) {
  try {
    const res = await fetch(`${env.api()}/${env.version()}/${env.phoneId()}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${env.token()}`, "content-type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", ...to, ...payload(m) }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("[whatsapp] could not send a reply:", res.status, (await res.text()).slice(0, 500));
  } catch (e) {
    console.error("[whatsapp] could not send a reply:", (e as Error).message);
  }
}
