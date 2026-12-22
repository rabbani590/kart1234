// Complaints in Postgres.
import type postgres from "postgres";
import type { ComplaintRecord, ComplaintsStore } from "./complaints-types";

type Sql = postgres.Sql;

export const COMPLAINTS_SQL = `
create table if not exists kart_complaints (
  id         text primary key,
  user_id    text not null references kart_users(id) on delete cascade,
  status     text not null,
  updated_at bigint not null,
  data       jsonb not null
);
create index if not exists kart_complaints_user on kart_complaints (user_id, updated_at desc);
create index if not exists kart_complaints_status on kart_complaints (status, updated_at desc);
alter table kart_complaints enable row level security;

-- The complaint a notification is about.
alter table kart_notifications add column if not exists complaint_id text;
`;

export function complaintsPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): ComplaintsStore {
  const one = (rows: postgres.Row[]) => (rows[0] ? (rows[0].data as ComplaintRecord) : null);
  return {
    addComplaint: (c) =>
      run(async (db) => {
        const rows = await db`insert into kart_complaints (id, user_id, status, updated_at, data)
          values (${c.id}, ${c.userId}, ${c.status}, ${c.updatedAt}, ${db.json(c as never)}) on conflict do nothing returning id`;
        return rows.length > 0;
      }),
    complaint: (id) => run(async (db) => one(await db`select data from kart_complaints where id = ${id}`)),
    complaints: ({ status, userId, limit }) =>
      run(async (db) =>
        (
          await db`select data from kart_complaints where true ${status ? db`and status = ${status}` : db``} ${userId ? db`and user_id = ${userId}` : db``}
            order by updated_at desc limit ${limit}`
        ).map((r) => r.data as ComplaintRecord),
      ),
    complaintCounts: () =>
      run(async (db) => Object.fromEntries((await db`select status, count(*)::int as n from kart_complaints group by status`).map((r) => [r.status, r.n]))),
    changeComplaint: (id, fn) =>
      run((db) =>
        db.begin(async (tx) => {
          const cur = one(await tx`select data from kart_complaints where id = ${id} for update`);
          if (!cur) return null;
          const next = fn(cur);
          await tx`update kart_complaints set status = ${next.status}, updated_at = ${next.updatedAt}, data = ${tx.json(next as never)} where id = ${id}`;
          return next;
        }),
      ) as Promise<ComplaintRecord | null>,
  };
}
