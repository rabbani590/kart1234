// Khata (credit book): buy now, settle by the end of the month. What is owed is always
// worked out from the khata orders minus the payments, so a cancelled order drops off by itself.
import { KHATA_DEFAULT_LIMIT, KHATA_TRUSTED_ORDERS, khataSummary } from "@/lib/khata";
import { ApiError, int, str } from "./http";
import { getStore, newId, type UserRecord } from "./db";
import { requireDemoPayments } from "./payments-mode";
import { statusOf } from "./store/types";
import type { KhataAccount, KhataState } from "./store/accounts-types";

const MAX_LIMIT = 100_000;

export const summaryOf = (s: KhataState, now = Date.now()) => khataSummary(s.bought, s.payments, s.account?.limit ?? KHATA_DEFAULT_LIMIT, now);

function view(s: KhataState) {
  const a = s.account;
  return {
    status: a?.status ?? "none",
    limit: a?.limit ?? KHATA_DEFAULT_LIMIT,
    name: a?.name ?? "",
    phone: a?.phone ?? "",
    appliedAt: a?.appliedAt ?? null,
    approvedAt: a?.approvedAt ?? null,
    ...summaryOf(s),
    purchases: s.bought,
    payments: s.payments,
  };
}

async function deliveredOrders(user: UserRecord) {
  return (await getStore().listOrders(user.id, 200)).filter((o) => statusOf(o) === "delivered").length;
}

export async function getKhata(user: UserRecord) {
  const [s, delivered] = await Promise.all([getStore().khata(user.id), deliveredOrders(user)]);
  return { ...view(s), deliveredOrders: delivered, trustedAt: KHATA_TRUSTED_ORDERS };
}

/** Regulars who owe nothing are approved at once; everyone else waits for the store. */
export async function applyKhata(user: UserRecord, body: Record<string, unknown>) {
  const name = str(body.name, "name", { max: 60, required: false }) || user.name || "";
  if (name.length < 2) throw new ApiError(400, "missing_field", "Enter your name.");
  const trusted = (await deliveredOrders(user)) >= KHATA_TRUSTED_ORDERS;
  await getStore().changeKhata(user.id, (s) => {
    if (s.account && s.account.status !== "none") throw new ApiError(409, "khata_exists", "You already have a khata.");
    const now = Date.now();
    const ok = trusted && summaryOf(s, now).due === 0;
    return {
      account: {
        status: ok ? "approved" : "pending",
        limit: s.account?.limit ?? KHATA_DEFAULT_LIMIT,
        name,
        phone: user.phone, // the number proved by OTP, not one typed into a form
        appliedAt: now,
        ...(ok ? { approvedAt: now } : {}),
      },
    };
  });
  return getKhata(user);
}

function payment(s: KhataState, amount: number, method: string, by: "customer" | "store") {
  const { due } = summaryOf(s);
  if (!due) throw new ApiError(409, "nothing_due", "Nothing is due on this khata.");
  if (amount > due) throw new ApiError(400, "too_much", `Only ₹${due} is due on this khata.`, { due });
  return { payment: { id: newId("kp"), amount, at: Date.now(), method, by } };
}

/** What the customer wants to pay online, checked before they pay it. */
export async function khataAmount(user: UserRecord, raw: unknown) {
  const amount = int(raw, "amount", 1, MAX_LIMIT * 10);
  payment(await getStore().khata(user.id), amount, "", "customer");
  return amount;
}

/** Money the customer really paid (payments.ts). If the khata was settled meanwhile, it counts as paid ahead. */
export async function addPaidKhata(user: UserRecord, amount: number, id: string) {
  await getStore().changeKhata(user.id, (s) => (s.payments.some((p) => p.id === id) ? {} : { payment: { id, amount, at: Date.now(), method: "online payment", by: "customer" } }));
}

/** Pretend payment, on test copies of the site only. Cash is only recorded by the store, which has seen it. */
export async function payKhata(user: UserRecord, body: Record<string, unknown>) {
  const amount = int(body.amount, "amount", 1, MAX_LIMIT * 10);
  const method = str(body.method, "method", { max: 20, required: false }) || "UPI";
  if (method !== "UPI") throw new ApiError(400, "bad_field", "Pay by UPI here. For cash, pay at the store and they will add it to your khata.");
  requireDemoPayments();
  await getStore().changeKhata(user.id, (s) => payment(s, amount, method, "customer"));
  return getKhata(user);
}

// ---------- Store admin ----------

export async function listKhatas() {
  const all = await getStore().listKhatas();
  const rank = { pending: 0, approved: 1, paused: 2, none: 3 };
  return all
    .map((s) => ({ userId: s.userId, ...view(s) }))
    .filter((k) => k.status !== "none" || k.due > 0) // a closed khata stays listed while money is owed
    .sort((a, b) => rank[a.status] - rank[b.status] || b.overdue - a.overdue || b.due - a.due);
}

const FROM: Record<string, { from: string[]; to: KhataAccount["status"] }> = {
  approve: { from: ["pending"], to: "approved" },
  pause: { from: ["approved"], to: "paused" },
  resume: { from: ["paused"], to: "approved" },
  close: { from: ["pending", "approved", "paused"], to: "none" },
};

export async function updateKhata(userId: string, body: Record<string, unknown>) {
  const limit = body.limit === undefined ? undefined : int(body.limit, "limit", 0, MAX_LIMIT);
  const step = body.action === undefined ? undefined : FROM[String(body.action)];
  if (body.action !== undefined && !step) throw new ApiError(400, "bad_field", `action must be one of: ${Object.keys(FROM).join(", ")}.`);
  if (!step && limit === undefined) throw new ApiError(400, "missing_field", "Send an action, a limit, or both.");
  const s = await getStore().changeKhata(userId, (s) => {
    if (!s.account) throw new ApiError(404, "not_found", "This customer has no khata.");
    const a = { ...s.account };
    if (step) {
      if (!step.from.includes(a.status)) throw new ApiError(409, "bad_status", `Can't ${body.action} a khata that is ${a.status}.`);
      a.status = step.to;
      if (body.action === "approve") a.approvedAt = Date.now();
    }
    if (limit !== undefined) a.limit = limit;
    return { account: a };
  });
  return { userId, ...view(s) };
}

export async function recordCash(userId: string, body: Record<string, unknown>) {
  const amount = int(body.amount, "amount", 1, MAX_LIMIT * 10);
  const s = await getStore().changeKhata(userId, (s) => {
    if (!s.account) throw new ApiError(404, "not_found", "This customer has no khata.");
    return payment(s, amount, "Cash at store", "store");
  });
  return { userId, ...view(s) };
}
