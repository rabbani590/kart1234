// Repeating deliveries (src/server/repeats.ts) in both data stores.
import type postgres from "postgres";
import type { RepeatDay, RepeatPlan } from "@/lib/repeats";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

/** A customer's plan. `days` holds what became of each day that was dealt with, for the last two months. */
export type RepeatRecord = Omit<RepeatPlan, "days"> & { userId: string; days: Record<string, RepeatDay> };

export interface RepeatsStore {
  /** Newest first, stopped ones left out. */
  repeatsOf(userId: string): Promise<RepeatRecord[]>;
  /** False when the customer already has `max` of them. */
  addRepeat(r: RepeatRecord, max: number): Promise<boolean>;
  /** Changes one plan while nobody else can. Pass userId to limit it to that customer's own. `change` throws to refuse. */
  changeRepeat(id: string, userId: string | null, change: (r: RepeatRecord) => RepeatRecord): Promise<RepeatRecord | null>;
  /** Every customer's plans that were not stopped, oldest first. */
  runningRepeats(): Promise<RepeatRecord[]>;
}

export type RepeatsData = { repeats?: RepeatRecord[] };

export const REPEATS_SQL = `
create table if not exists kart_repeats (
  id      text primary key,
  user_id text not null references kart_users(id) on delete cascade,
  at      bigint not null,
  stopped boolean not null default false,
  data    jsonb not null
);
create index if not exists kart_repeats_user on kart_repeats (user_id);
create index if not exists kart_repeats_running on kart_repeats (at) where not stopped;

-- One order for each plan and day, whatever goes wrong.
create unique index if not exists kart_orders_repeat on kart_orders ((data->'repeat'->>'id'), (data->'repeat'->>'date')) where data ? 'repeat';

alter table kart_repeats enable row level security;
`;

export function deleteRepeatsJson(d: RepeatsData, userId: string) {
  d.repeats = (d.repeats ?? []).filter((r) => r.userId !== userId);
}
export async function deleteRepeats(tx: Tx, userId: string) {
  await tx`delete from kart_repeats where user_id = ${userId}`;
}

export function repeatsJson(load: () => RepeatsData, write: <T>(fn: (d: RepeatsData) => T) => T): RepeatsStore {
  const running = () => (load().repeats ?? []).filter((r) => !r.stoppedAt);
  return {
    async repeatsOf(userId) {
      return structuredClone(running().filter((r) => r.userId === userId).reverse());
    },
    async addRepeat(r, max) {
      return write((d) => {
        if (running().filter((x) => x.userId === r.userId).length >= max) return false;
        d.repeats = [...(d.repeats ?? []), structuredClone(r)];
        return true;
      });
    },
    async changeRepeat(id, userId, change) {
      return write((d) => {
        const i = d.repeats?.findIndex((r) => r.id === id && (userId === null || r.userId === userId)) ?? -1;
        if (i < 0) return null;
        const next = change(structuredClone(d.repeats![i]));
        d.repeats![i] = structuredClone(next);
        return next;
      });
    },
    async runningRepeats() {
      return structuredClone(running());
    },
  };
}

export function repeatsPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): RepeatsStore {
  const of = (r: postgres.Row) => r.data as RepeatRecord;
  return {
    repeatsOf: (userId) => run(async (db) => (await db`select data from kart_repeats where user_id = ${userId} and not stopped order by at desc`).map(of)),
    addRepeat: (r, max) =>
      run((db) =>
        db.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(735131, hashtext(${r.userId}))`; // two at once must not both pass the limit
          const [{ n }] = await tx`select count(*)::int as n from kart_repeats where user_id = ${r.userId} and not stopped`;
          if (n >= max) return false;
          await tx`insert into kart_repeats (id, user_id, at, data) values (${r.id}, ${r.userId}, ${r.createdAt}, ${tx.json(r as never)})`;
          return true;
        }),
      ) as Promise<boolean>,
    changeRepeat: (id, userId, change) =>
      run((db) =>
        db.begin(async (tx) => {
          const [row] = await tx`select data from kart_repeats where id = ${id} ${userId ? tx`and user_id = ${userId}` : tx``} for update`;
          if (!row) return null;
          const next = change(of(row));
          await tx`update kart_repeats set data = ${tx.json(next as never)}, stopped = ${!!next.stoppedAt} where id = ${id}`;
          return next;
        }),
      ) as Promise<RepeatRecord | null>,
    runningRepeats: () => run(async (db) => (await db`select data from kart_repeats where not stopped order by at`).map(of)),
  };
}
