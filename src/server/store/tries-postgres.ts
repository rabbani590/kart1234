import type postgres from "postgres";
import { KNOWN_MS, type LoginTry, type TriesStore } from "./tries-types";

type Sql = postgres.Sql;

export const TRIES_SQL = `
create table if not exists kart_tries (
  id    text primary key,
  kind  text not null,
  login text not null,
  ip    text not null,
  at    bigint not null,
  ok    boolean not null default false
);
create index if not exists kart_tries_login on kart_tries (kind, login, at);
create index if not exists kart_tries_ip on kart_tries (kind, ip, at);
create index if not exists kart_tries_at on kart_tries (at);

alter table kart_tries enable row level security;
`;

export function triesPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): TriesStore {
  return {
    startTry: async (t, since, decide) => {
      const out = await run((db) =>
        db.begin(async (tx) => {
          // Always in the same order, so two tries can't wait for each other.
          for (const k of [`${t.kind}|login|${t.login}`, `${t.kind}|ip|${t.ip}`].sort()) await tx`select pg_advisory_xact_lock(735129, hashtext(${k}))`;
          const rows = await tx`select id, kind, login, ip, at, ok from kart_tries
            where kind = ${t.kind} and (login = ${t.login} or ip = ${t.ip}) and (at >= ${since} or ok) order by at`;
          const known = rows.some((r) => r.ok && r.login === t.login && r.ip === t.ip);
          const blocked = decide(rows.filter((r) => !r.ok).map((r): LoginTry => ({ id: r.id, kind: r.kind, login: r.login, ip: r.ip, at: Number(r.at) })), known);
          if (blocked !== null) return { blocked };
          await tx`insert into kart_tries (id, kind, login, ip, at) values (${t.id}, ${t.kind}, ${t.login}, ${t.ip}, ${t.at})`;
          return { blocked: null };
        }),
      );
      return out.blocked as Awaited<ReturnType<typeof decide>>;
    },
    endTry: (t, how) =>
      run(async (db) => {
        if (how === "undo") return void (await db`delete from kart_tries where id = ${t.id}`);
        await db.begin(async (tx) => {
          await tx`delete from kart_tries where kind = ${t.kind} and login = ${t.login} and ip = ${t.ip}`;
          await tx`insert into kart_tries (id, kind, login, ip, at, ok) values (${t.id}, ${t.kind}, ${t.login}, ${t.ip}, ${t.at}, true)`;
          await tx`delete from kart_tries where at < ${t.at - KNOWN_MS} or (not ok and at < ${t.at - 2 * 86400_000})`;
        });
      }),
  };
}
