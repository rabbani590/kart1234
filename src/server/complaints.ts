// Complaints: a customer writes, with photos when they help, and the admin answers. The photos
// are private: only that customer and the store team can open them.
import { randomInt } from "node:crypto";
import { COMPLAINT_PHOTOS, COMPLAINT_TEXT_MAX, COMPLAINT_TOPICS, canWrite, type Complaint, type ComplaintMessage, type ComplaintStatus, type ComplaintTopic } from "@/lib/complaints";
import { ApiError, str } from "./http";
import { getStore, newId, type UserRecord } from "./db";
import { notifyComplaint } from "./notify";
import { photoResponse, savePhoto } from "./photos";
import { storeIdOf } from "./store/types";
import type { ComplaintRecord } from "./store/complaints-types";

const MAX_OPEN = 5; // complaints one customer can have waiting
const MAX_A_DAY = 30; // messages one customer can send in 24 hours, over all complaints
const MAX_MESSAGES = 200; // in one complaint
const PHOTOS_PER_CUSTOMER = 40;
const DAY = 86400_000;

const photosOwner = (userId: string) => `user:${userId}`;

const toApi = (c: ComplaintRecord): Complaint => ({
  id: c.id,
  topic: c.topic,
  orderId: c.orderId ?? null,
  status: c.status,
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
  unread: c.unread,
  messages: c.messages,
});
const toAdmin = (c: ComplaintRecord) => ({ ...toApi(c), storeId: c.storeId ?? null, customer: { id: c.userId, name: c.name ?? null, phone: c.phone } });

/** str() lets a text of only spaces through as "". */
function textOf(v: unknown) {
  const text = str(v, "text", { max: COMPLAINT_TEXT_MAX });
  if (!text) throw new ApiError(400, "missing_field", "text is required.");
  return text;
}

const noSuch = () => new ApiError(404, "not_found", "Complaint not found.");

// ---------- Photos ----------

/** Runs `save` with the ids of the saved photos, and takes them off again when it fails. */
export async function withPhotos<T>(userId: string, v: unknown, save: (ids: string[]) => Promise<T>): Promise<T> {
  if (v !== undefined && !Array.isArray(v)) throw new ApiError(400, "bad_field", "photos must be a list.");
  const list = v ?? [];
  if (list.length > COMPLAINT_PHOTOS) throw new ApiError(400, "bad_field", `Send up to ${COMPLAINT_PHOTOS} photos.`);
  const ids: string[] = [];
  try {
    for (const p of list) ids.push(await savePhoto(photosOwner(userId), p, { public: false, maxFiles: PHOTOS_PER_CUSTOMER }));
    return await save(ids);
  } catch (e) {
    if (ids.length) await getStore().deleteFiles(ids);
    throw e;
  }
}

/** A photo a customer sent. userId: only this customer's; left out: any customer's, for the store team. */
export async function customerPhoto(id: string, userId?: string) {
  const f = /^[\w-]{10,40}$/.test(id) ? await getStore().file(id) : null;
  if (!f || (userId === undefined ? !f.owner.startsWith("user:") : f.owner !== photosOwner(userId))) throw new ApiError(404, "not_found", "Photo not found.");
  return photoResponse(f, "private, max-age=3600");
}

// ---------- Customer ----------

const message = (from: ComplaintMessage["from"], text: string, photos: string[], at: number): ComplaintMessage => ({ id: newId("msg"), at, from, text, photos });

async function checkDaily(userId: string) {
  const mine = await getStore().complaints({ userId, limit: 200 });
  const since = Date.now() - DAY;
  const sent = mine.reduce((n, c) => n + c.messages.filter((m) => m.from === "customer" && m.at > since).length, 0);
  if (sent >= MAX_A_DAY) throw new ApiError(429, "too_many_messages", "You have sent many messages today. Please write again tomorrow, or call the store.");
  return mine;
}

export async function newComplaint(user: UserRecord, body: Record<string, unknown>) {
  const topic = str(body.topic, "topic", { max: 20 }) as ComplaintTopic;
  if (!COMPLAINT_TOPICS.some((t) => t.id === topic)) throw new ApiError(400, "bad_field", `topic must be one of: ${COMPLAINT_TOPICS.map((t) => t.id).join(", ")}.`);
  const text = textOf(body.text);
  const orderId = str(body.orderId, "orderId", { max: 30, required: false });
  const order = orderId ? await getStore().findOrder(orderId) : null;
  if (orderId && order?.userId !== user.id) throw new ApiError(404, "not_found", "Order not found.");
  const mine = await checkDaily(user.id);
  if (mine.filter((c) => c.status !== "closed").length >= MAX_OPEN) {
    throw new ApiError(409, "too_many_open", `You already have ${MAX_OPEN} open complaints. Please add to one of those.`);
  }
  return withPhotos(user.id, body.photos, async (photos) => {
    const now = Date.now();
    const c: ComplaintRecord = {
      id: "",
      userId: user.id,
      ...(user.name ? { name: user.name } : {}),
      phone: user.phone,
      topic,
      ...(order ? { orderId: order.id, storeId: storeIdOf(order) } : {}),
      status: "open",
      createdAt: now,
      updatedAt: now,
      unread: false,
      messages: [message("customer", text, photos, now)],
    };
    for (let i = 0; i < 10; i++) {
      c.id = `C${randomInt(100000, 1000000)}`;
      if (await getStore().addComplaint(c)) return toApi(c);
    }
    throw new Error("no free complaint number");
  });
}

export async function myComplaints(user: UserRecord) {
  return (await getStore().complaints({ userId: user.id, limit: 100 })).map(toApi);
}

async function change(id: string, userId: string | null, fn: (c: ComplaintRecord) => ComplaintRecord) {
  const c = await getStore().changeComplaint(id, (cur) => {
    if (userId !== null && cur.userId !== userId) throw noSuch();
    return fn(cur);
  });
  if (!c) throw noSuch();
  return c;
}

/** Opening it marks the answer as read. */
export async function openComplaint(user: UserRecord, id: string) {
  const c = await getStore().complaint(id);
  if (!c || c.userId !== user.id) throw noSuch();
  return toApi(c.unread ? await change(id, user.id, (x) => ({ ...x, unread: false })) : c);
}

/** { text, photos? } adds a message; { close: true } says it is solved. */
export async function customerReply(user: UserRecord, id: string, body: Record<string, unknown>) {
  if (body.close === true) return toApi(await change(id, user.id, (c) => ({ ...c, status: "closed", unread: false, updatedAt: Date.now() })));
  const text = textOf(body.text);
  const c = await getStore().complaint(id);
  if (!c || c.userId !== user.id) throw noSuch();
  await checkDaily(user.id);
  return withPhotos(user.id, body.photos, async (photos) => {
    const now = Date.now();
    return toApi(
      await change(id, user.id, (c) => {
        if (!canWrite(c, now)) throw new ApiError(409, "closed", "This complaint was closed long ago. Please start a new one.");
        if (c.messages.length >= MAX_MESSAGES) throw new ApiError(409, "too_long", "This complaint has too many messages. Please start a new one.");
        return { ...c, status: "open", unread: false, updatedAt: now, messages: [...c.messages, message("customer", text, photos, now)] };
      }),
    );
  });
}

// ---------- Admin ----------

const STATUSES: ComplaintStatus[] = ["open", "answered", "closed"];

export async function adminComplaints(q: { status: string | null; userId: string | null; limit: number }) {
  if (q.status && !STATUSES.includes(q.status as ComplaintStatus)) throw new ApiError(400, "bad_field", `status must be one of: ${STATUSES.join(", ")}.`);
  const [list, n] = await Promise.all([
    getStore().complaints({ ...(q.status ? { status: q.status as ComplaintStatus } : {}), ...(q.userId ? { userId: q.userId } : {}), limit: q.limit }),
    getStore().complaintCounts(),
  ]);
  return { complaints: list.map(toAdmin), counts: { open: n.open ?? 0, answered: n.answered ?? 0, closed: n.closed ?? 0 } };
}

export async function adminComplaint(id: string) {
  const c = await getStore().complaint(id);
  if (!c) throw noSuch();
  return toAdmin(c);
}

/** { text?, close? }: an answer, closing it, or both. The customer is told about an answer. */
export async function adminReply(id: string, body: Record<string, unknown>) {
  const close = body.close === true;
  const text = close && !body.text ? "" : textOf(body.text);
  const now = Date.now();
  const c = await change(id, null, (c) => ({
    ...c,
    status: close ? "closed" : "answered",
    updatedAt: now,
    ...(text ? { unread: true, messages: [...c.messages, message("store", text, [], now)] } : {}),
  }));
  if (text) await notifyComplaint(c.userId, c.id, text);
  return toAdmin(c);
}
