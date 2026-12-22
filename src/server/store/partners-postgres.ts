// Registrations and photos in Postgres. Photos are kept in the database itself, so private
// papers can only leave it through our own server and no other storage service is needed.
import type postgres from "postgres";
import type { ApplicationRecord, FileMeta, PartnersStore, StoredFile } from "./partners-types";

type Sql = postgres.Sql;

export const PARTNERS_SQL = `
create table if not exists kart_applications (
  id         text primary key,
  phone      text not null unique,
  status     text not null,
  updated_at bigint not null,
  data       jsonb not null
);
create index if not exists kart_applications_status on kart_applications (status, updated_at desc);

create table if not exists kart_files (
  id     text primary key,
  owner  text not null,
  public boolean not null default false,
  type   text not null,
  size   int not null,
  at     bigint not null,
  data   bytea not null
);
create index if not exists kart_files_owner on kart_files (owner);

alter table kart_applications enable row level security;
alter table kart_files enable row level security;
`;

const toMeta = (r: postgres.Row): FileMeta => ({ id: r.id, owner: r.owner, public: r.public, type: r.type, size: r.size, at: Number(r.at) });

export function partnersPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): PartnersStore {
  const one = (rows: postgres.Row[]) => (rows[0] ? (rows[0].data as ApplicationRecord) : null);
  return {
    addApplication: (a) =>
      run(async (db) => {
        const rows = await db`insert into kart_applications (id, phone, status, updated_at, data)
          values (${a.id}, ${a.phone}, ${a.status}, ${a.updatedAt}, ${db.json(a as never)}) on conflict do nothing returning id`;
        return rows.length > 0;
      }),
    application: (id) => run(async (db) => one(await db`select data from kart_applications where id = ${id}`)),
    applicationByPhone: (phone) => run(async (db) => one(await db`select data from kart_applications where phone = ${phone}`)),
    applications: ({ status, limit }) =>
      run(async (db) =>
        (await db`select data from kart_applications ${status ? db`where status = ${status}` : db``} order by updated_at desc limit ${limit}`).map((r) => r.data as ApplicationRecord),
      ),
    applicationCounts: () =>
      run(async (db) => Object.fromEntries((await db`select status, count(*)::int as n from kart_applications group by status`).map((r) => [r.status, r.n]))),
    changeApplication: (id, fn) =>
      run((db) =>
        db.begin(async (tx) => {
          const cur = one(await tx`select data from kart_applications where id = ${id} for update`);
          if (!cur) return null;
          const next = fn(cur);
          await tx`update kart_applications set status = ${next.status}, updated_at = ${next.updatedAt}, data = ${tx.json(next as never)} where id = ${id}`;
          return next;
        }),
      ) as Promise<ApplicationRecord | null>,
    deleteApplications: (ids) =>
      run(async (db) => {
        await db.begin(async (tx) => {
          await tx`delete from kart_files where owner = any(${ids})`;
          await tx`delete from kart_applications where id = any(${ids})`;
        });
      }),
    staleDrafts: (before) => run(async (db) => (await db`select id from kart_applications where status = 'draft' and updated_at < ${before}`).map((r) => r.id as string)),

    addFile: (f, { maxFiles, maxTotal }) =>
      run((db) =>
        db.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(735126)`; // two uploads at once must not both pass the limits
          const [n] = await tx`select count(*) filter (where owner = ${f.owner})::int as mine, coalesce(sum(size), 0)::bigint as total from kart_files`;
          if (n.mine >= maxFiles) return "too_many" as const;
          if (Number(n.total) + f.size > maxTotal) return "full" as const;
          await tx`insert into kart_files (id, owner, public, type, size, at, data) values (${f.id}, ${f.owner}, ${f.public}, ${f.type}, ${f.size}, ${f.at}, ${f.data})`;
          return "ok" as const;
        }),
      ) as Promise<"ok" | "too_many" | "full">,
    file: (id) =>
      run(async (db) => {
        const [r] = await db`select * from kart_files where id = ${id}`;
        return r ? ({ ...toMeta(r), data: Buffer.from(r.data) } satisfies StoredFile) : null;
      }),
    fileMeta: (id) =>
      run(async (db) => {
        const [r] = await db`select id, owner, public, type, size, at from kart_files where id = ${id}`;
        return r ? toMeta(r) : null;
      }),
    filesOf: (owner) => run(async (db) => (await db`select id, owner, public, type, size, at from kart_files where owner = ${owner}`).map(toMeta)),
    moveFiles: (ids, to) =>
      run(async (db) => {
        if (ids.length) await db`update kart_files set owner = ${to.owner}, public = ${to.public} where id = any(${ids})`;
      }),
    deleteFiles: (ids) =>
      run(async (db) => {
        if (ids.length) await db`delete from kart_files where id = any(${ids})`;
      }),
  };
}
