// Change log and referrals in Postgres.
import type postgres from "postgres";
import { moveWallet } from "./accounts-postgres";
import type { ChangeEntry, OpsStore, Referral } from "./ops-types";
import { deletedPhone } from "./types";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export const OPS_SQL = `
create table if not exists kart_changes (
  id   text primary key,
  at   bigint not null,
  kind text not null,
  what text not null,
  data jsonb not null
);
create index if not exists kart_changes_at on kart_changes (at desc);

create table if not exists kart_referral_codes (
  code    text primary key,
  user_id text not null unique
);
create table if not exists kart_referrals (
  friend_id   text primary key,
  referrer_id text not null,
  at          bigint not null,
  rewarded_at bigint,
  data        jsonb not null
);
create index if not exists kart_referrals_referrer on kart_referrals (referrer_id);

alter table kart_changes enable row level security;
alter table kart_referral_codes enable row level security;
alter table kart_referrals enable row level security;
`;

/** Account deletion: the code goes, and friendships that never paid. Paid ones stay as records of money given. */
export async function deleteReferrals(tx: Tx, userId: string) {
  await tx`delete from kart_referral_codes where user_id = ${userId}`;
  await tx`delete from kart_referrals where rewarded_at is null and (friend_id = ${userId} or referrer_id = ${userId})`;
}

const toReferral = (r: postgres.Row) => r.data as Referral;

export function opsPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): OpsStore {
  return {
    addChanges: (list) =>
      run(async (db) => {
        for (let i = 0; i < list.length; i += 500) {
          const rows = list.slice(i, i + 500).map((c) => ({ id: c.id, at: c.at, kind: c.kind, what: c.what, data: db.json(c as never) }));
          await db`insert into kart_changes ${db(rows, "id", "at", "kind", "what", "data")} on conflict do nothing`;
        }
      }),
    changes: ({ kind, search, after, limit }) =>
      run(async (db) => {
        const q = search?.trim() ? `%${search.trim().toLowerCase()}%` : null;
        return (
          await db`select data from kart_changes where true ${after ? db`and (at, id) < (${after.at}, ${after.id})` : db``} ${kind ? db`and kind = ${kind}` : db``}
            ${q ? db`and (lower(what) like ${q} or lower(data->'by'->>'name') like ${q})` : db``} order by at desc, id desc limit ${limit}`
        ).map((r) => r.data as ChangeEntry);
      }),
    joinedBetween: (start, end) =>
      run(async (db) =>
        (await db`select created_at from kart_users where phone not like 'deleted:%' and created_at >= ${start} and created_at < ${end}`).map((r) => Number(r.created_at)),
      ),
    firstOrders: (userIds) =>
      run(async (db) =>
        userIds.length
          ? Object.fromEntries(
              (await db`select user_id, min(placed_at) as at from kart_orders where user_id = any(${userIds}) and cancelled_at is null group by user_id`).map((r) => [r.user_id, Number(r.at)]),
            )
          : {},
      ),
    referralCode: (userId, fresh) =>
      run(async (db) => {
        await db`insert into kart_referral_codes (code, user_id) values (${fresh}, ${userId}) on conflict do nothing`;
        const [r] = await db`select code from kart_referral_codes where user_id = ${userId}`;
        return r ? String(r.code) : false;
      }),
    referrerOf: (code) =>
      run(async (db) => {
        const [r] = await db`select user_id from kart_referral_codes where code = ${code}`;
        return r ? String(r.user_id) : null;
      }),
    addReferral: (r, max) =>
      run((db) =>
        db.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(735128, hashtext(${r.referrerId}))`; // two friends at once must not both pass the limit
          const [{ n }] = await tx`select count(*)::int as n from kart_referrals where referrer_id = ${r.referrerId}`;
          if (n >= max) return false;
          const rows = await tx`insert into kart_referrals (friend_id, referrer_id, at, data) values (${r.friendId}, ${r.referrerId}, ${r.at}, ${tx.json(r as never)})
            on conflict do nothing returning friend_id`;
          return rows.length > 0;
        }),
      ) as Promise<boolean>,
    referralOf: (friendId) =>
      run(async (db) => {
        const [r] = await db`select data from kart_referrals where friend_id = ${friendId}`;
        return r ? toReferral(r) : null;
      }),
    referralsBy: (userId) => run(async (db) => (await db`select data from kart_referrals where referrer_id = ${userId} order by at desc`).map(toReferral)),
    referrals: (limit) =>
      run(async (db) => {
        const rows = await db`select data from kart_referrals order by at desc limit ${limit}`;
        const [t] = await db`select count(*)::int as total, count(rewarded_at)::int as rewarded,
          coalesce(sum(coalesce((data->>'referrerReward')::int, 0) + coalesce((data->>'friendReward')::int, 0)), 0)::int as paid from kart_referrals`;
        return { list: rows.map(toReferral), total: t.total, rewarded: t.rewarded, paid: t.paid };
      }),
    rewardReferral: (friendId, pay) =>
      run((db) =>
        db.begin(async (tx) => {
          const [row] = await tx`select data from kart_referrals where friend_id = ${friendId} and rewarded_at is null for update`;
          if (!row) return false;
          const r = toReferral(row);
          // Always in the same order, so two rewards at once can't wait for each other.
          const users = await tx`select id, phone from kart_users where id = any(${[r.referrerId, friendId]}) order by id for update`;
          const live = (id: string) => users.some((u) => u.id === id && u.phone !== deletedPhone(id));
          const give = async (id: string, amount: number, note: string) => {
            if (!amount || !live(id)) return 0;
            await moveWallet(tx, id, amount, note);
            return amount;
          };
          const referrerReward = await give(r.referrerId, pay.referrer, "Referral reward: your friend's first order");
          const friendReward = await give(friendId, pay.friend, "Welcome reward for joining through a friend");
          const next: Referral = { ...r, referrerReward, friendReward, rewardedAt: pay.at, orderId: pay.orderId };
          await tx`update kart_referrals set rewarded_at = ${pay.at}, data = ${tx.json(next as never)} where friend_id = ${friendId}`;
          return true;
        }),
      ) as Promise<boolean>,
  };
}
