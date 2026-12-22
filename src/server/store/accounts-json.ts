// Khata, family and regular lists in the JSON file store.
import type { KhataPayment } from "@/lib/khata";
import { AlreadyInFamily, type AccountsStore, type FamilyRecord, type KhataAccount, type KhataState, type OrderCharge, type RegularListRecord } from "./accounts-types";
import { newId, type OrderRecord, type UserRecord, type WalletTxn } from "./types";

export type AccountsData = {
  khata?: Record<string, KhataAccount>;
  khataPayments?: (KhataPayment & { userId: string })[]; // newest first
  families?: FamilyRecord[];
  regularLists?: Record<string, RegularListRecord>;
};
export type Data = AccountsData & { users: UserRecord[]; orders: OrderRecord[]; txns: (WalletTxn & { userId: string })[] };

const copy = <T>(x: T): T => structuredClone(x);

export function khataOf(d: Data, userId: string): KhataState {
  return copy({
    account: d.khata?.[userId] ?? null,
    payments: (d.khataPayments ?? []).filter((p) => p.userId === userId).map((p): KhataPayment => ({ id: p.id, amount: p.amount, at: p.at, method: p.method, by: p.by })),
    bought: d.orders.filter((o) => o.userId === userId && o.paymentKind === "khata" && !o.cancelledAt).map((o) => ({ id: o.id, placedAt: o.placedAt, total: o.total })),
  });
}

const spentBy = (d: Data, id: string, since: number) =>
  d.orders.filter((o) => o.orderedBy?.id === id && !o.cancelledAt && o.placedAt >= since).reduce((n, o) => n + o.total, 0);

export function moveWallet(d: Data, userId: string, amount: number, note: string, id = newId("wt")) {
  const u = d.users.find((x) => x.id === userId);
  if (!u) throw new Error("user not found");
  u.wallet += amount;
  d.txns.unshift({ id, userId, at: Date.now(), amount, note });
}

/** Runs the checks for createOrder. The wallet is charged afterwards, once the order has its number. */
export function checkCharge(d: Data, c: OrderCharge) {
  c.check({
    balance: d.users.find((u) => u.id === c.walletUserId)?.wallet ?? 0,
    khata: c.khata ? khataOf(d, c.userId) : undefined,
    memberSpent: c.member ? spentBy(d, c.member.id, c.member.since) : undefined,
    couponUsed: !!c.coupon && d.orders.some((o) => o.userId === c.userId && o.coupon === c.coupon && !o.cancelledAt),
  });
}

export function takeCharge(d: Data, c: OrderCharge, orderId: string) {
  if (c.walletAmount > 0) moveWallet(d, c.walletUserId, -c.walletAmount, `Paid for order #${orderId}`);
}

/** Account deletion: khata, regular list and family go. A family without its owner is deleted. */
export function deleteAccounts(d: Data, userId: string) {
  delete d.khata?.[userId];
  delete d.regularLists?.[userId];
  d.khataPayments = (d.khataPayments ?? []).filter((p) => p.userId !== userId);
  d.families = (d.families ?? []).filter((f) => f.ownerId !== userId).map((f) => ({ ...f, members: f.members.filter((m) => m.userId !== userId) }));
}

function checkMembers(d: Data, f: FamilyRecord) {
  const mine = f.members.flatMap((m) => m.userId ?? []);
  const taken = (d.families ?? []).some((x) => x.id !== f.id && x.members.some((m) => m.userId && mine.includes(m.userId)));
  if (taken || new Set(mine).size !== mine.length) throw new AlreadyInFamily();
}

export function addKhataPayment(d: Data, userId: string, p: KhataPayment) {
  (d.khataPayments ??= []).unshift({ ...p, userId });
}

export function accountsJson(load: () => Data, write: <T>(fn: (d: Data) => T) => T): AccountsStore {
  return {
    async creditWallet(userId, amount, note, check, id) {
      write((d) => {
        if (id && d.txns.some((t) => t.id === id)) return;
        check?.(d.users.find((u) => u.id === userId)?.wallet ?? 0);
        moveWallet(d, userId, amount, note, id);
      });
    },
    async khata(userId) {
      return khataOf(load(), userId);
    },
    async changeKhata(userId, fn) {
      return write((d) => {
        const { account, payment } = fn(khataOf(d, userId));
        if (account) (d.khata ??= {})[userId] = account;
        if (payment) addKhataPayment(d, userId, payment);
        return khataOf(d, userId);
      });
    },
    async listKhatas() {
      const d = load();
      return Object.keys(d.khata ?? {}).map((userId) => ({ userId, ...khataOf(d, userId) }));
    },
    async familyOf(userId) {
      const f = load().families?.find((x) => x.members.some((m) => m.userId === userId));
      return f ? copy(f) : null;
    },
    async familyByCode(code) {
      const f = load().families?.find((x) => x.code === code);
      return f ? copy(f) : null;
    },
    async createFamily(f) {
      write((d) => {
        checkMembers(d, f);
        (d.families ??= []).push(copy(f));
      });
    },
    async changeFamily(id, fn) {
      return write((d) => {
        const list = (d.families ??= []);
        const i = list.findIndex((x) => x.id === id);
        if (i < 0) return null;
        const next = fn(copy(list[i]));
        if (next) {
          checkMembers(d, next);
          list[i] = copy(next);
        } else list.splice(i, 1);
        return next;
      });
    },
    async memberSpend(ids, since) {
      const d = load();
      return Object.fromEntries(ids.map((id) => [id, spentBy(d, id, since)]));
    },
    async memberOrders(ids, limit) {
      return copy(load().orders.filter((o) => o.orderedBy && ids.includes(o.orderedBy.id)).slice(0, limit));
    },
    async regularList(userId) {
      return copy(load().regularLists?.[userId] ?? { items: {}, updatedAt: 0, lastAddedAt: 0 });
    },
    async saveRegularList(userId, list) {
      write((d) => {
        (d.regularLists ??= {})[userId] = copy(list);
      });
    },
  };
}
