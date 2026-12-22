// Change log and referrals in the JSON file store.
import { moveWallet, type Data as BaseData } from "./accounts-json";
import type { ChangeEntry, OpsStore, Referral } from "./ops-types";
import { deletedPhone, isDeleted } from "./types";

export type OpsData = { changes?: ChangeEntry[]; referralCodes?: Record<string, string>; referrals?: Referral[] }; // changes and referrals: newest first; codes: code -> user id
type Data = OpsData & BaseData;

const KEEP = 5000; // log entries in the file
const copy = <T>(x: T): T => structuredClone(x);

/** Account deletion: the code goes, and friendships that never paid. Paid ones stay as records of money given. */
export function deleteReferrals(d: OpsData, userId: string) {
  for (const [code, id] of Object.entries(d.referralCodes ?? {})) if (id === userId) delete d.referralCodes![code];
  d.referrals = (d.referrals ?? []).filter((r) => r.rewardedAt || (r.friendId !== userId && r.referrerId !== userId));
}

export function opsJson(load: () => Data, write: <T>(fn: (d: Data) => T) => T): OpsStore {
  const refs = () => load().referrals ?? [];
  return {
    async addChanges(list) {
      if (list.length) write((d) => void (d.changes = [...copy(list), ...(d.changes ?? [])].slice(0, KEEP)));
    },
    async changes({ kind, search, after, limit }) {
      const q = search?.trim().toLowerCase();
      const all = load().changes ?? [];
      return copy(
        all
          .slice(after ? all.findIndex((c) => c.id === after.id) + 1 : 0)
          .filter((c) => (!kind || c.kind === kind) && (!q || c.what.toLowerCase().includes(q) || c.by.name.toLowerCase().includes(q)))
          .slice(0, limit),
      );
    },
    async joinedBetween(start, end) {
      return load().users.filter((u) => !isDeleted(u) && u.createdAt >= start && u.createdAt < end).map((u) => u.createdAt);
    },
    async firstOrders(userIds) {
      const ids = new Set(userIds);
      const first: Record<string, number> = {};
      for (const o of load().orders) if (ids.has(o.userId) && !o.cancelledAt) first[o.userId] = Math.min(first[o.userId] ?? Infinity, o.placedAt);
      return first;
    },
    async referralCode(userId, fresh) {
      return write((d) => {
        const codes = (d.referralCodes ??= {});
        const mine = Object.entries(codes).find(([, id]) => id === userId)?.[0];
        if (mine) return mine;
        if (codes[fresh]) return false as const;
        codes[fresh] = userId;
        return fresh;
      });
    },
    async referrerOf(code) {
      return load().referralCodes?.[code] ?? null;
    },
    async addReferral(r, max) {
      return write((d) => {
        const all = (d.referrals ??= []);
        if (all.some((x) => x.friendId === r.friendId) || all.filter((x) => x.referrerId === r.referrerId).length >= max) return false;
        all.unshift(copy(r));
        return true;
      });
    },
    async referralOf(friendId) {
      return copy(refs().find((r) => r.friendId === friendId) ?? null);
    },
    async referralsBy(userId) {
      return copy(refs().filter((r) => r.referrerId === userId));
    },
    async referrals(limit) {
      const all = refs();
      return {
        list: copy(all.slice(0, limit)),
        total: all.length,
        rewarded: all.filter((r) => r.rewardedAt).length,
        paid: all.reduce((n, r) => n + (r.referrerReward ?? 0) + (r.friendReward ?? 0), 0),
      };
    },
    async rewardReferral(friendId, pay) {
      return write((d) => {
        const r = d.referrals?.find((x) => x.friendId === friendId && !x.rewardedAt);
        if (!r) return false;
        const live = (id: string) => d.users.some((u) => u.id === id && u.phone !== deletedPhone(id));
        const give = (id: string, amount: number, note: string) => {
          if (!amount || !live(id)) return 0;
          moveWallet(d, id, amount, note);
          return amount;
        };
        r.referrerReward = give(r.referrerId, pay.referrer, "Referral reward: your friend's first order");
        r.friendReward = give(friendId, pay.friend, "Welcome reward for joining through a friend");
        r.rewardedAt = pay.at;
        r.orderId = pay.orderId;
        return true;
      });
    },
  };
}
