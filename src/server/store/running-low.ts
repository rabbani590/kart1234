// Each customer's "Running low?" choices, and which reminders were already sent.
import type postgres from "postgres";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export type LowState = {
  off?: boolean; // they switched the reminders off
  alerts?: boolean; // they asked for messages too (inbox and phone); off until they do
  later?: Record<string, number>; // need -> no reminder before this time ("I still have some")
  never?: Record<string, string>; // need -> product name, never to be reminded of
  sent?: Record<string, number>; // need -> the purchase (its time) a message was sent for
  sentAt?: number;
};

export interface RunningLowStore {
  lowState(userId: string): Promise<LowState>;
  /** Read-change-save of one customer's choices, safe against two requests at once. */
  changeLow<T>(userId: string, change: (s: LowState) => { state: LowState; result: T }): Promise<T>;
  /** Customers who want messages and got none since then, the longest waiting first. */
  lowAlertUsers(sentBefore: number, limit: number): Promise<string[]>;
}

export type RunningLowData = { runningLow?: Record<string, LowState> };

export const RUNNING_LOW_SQL = `
create table if not exists kart_running_low (
  user_id text primary key references kart_users(id) on delete cascade,
  alerts  boolean not null default false,
  sent_at bigint not null default 0,
  data    jsonb not null default '{}'::jsonb
);
create index if not exists kart_running_low_alerts on kart_running_low (sent_at) where alerts;

alter table kart_running_low enable row level security;
`;

const wantsAlerts = (s: LowState) => !!s.alerts && !s.off;

export const deleteRunningLowJson = (d: RunningLowData, userId: string) => void delete d.runningLow?.[userId];
export const deleteRunningLow = async (tx: Tx, userId: string) => void (await tx`delete from kart_running_low where user_id = ${userId}`);

export function runningLowJson(write: <T>(fn: (d: RunningLowData) => T) => T): RunningLowStore {
  return {
    async lowState(userId) {
      return write((d) => structuredClone(d.runningLow?.[userId] ?? {}));
    },
    async changeLow(userId, change) {
      return write((d) => {
        const { state, result } = change(structuredClone(d.runningLow?.[userId] ?? {}));
        (d.runningLow ??= {})[userId] = structuredClone(state);
        return result;
      });
    },
    async lowAlertUsers(sentBefore, limit) {
      return write((d) =>
        Object.entries(d.runningLow ?? {})
          .filter(([, s]) => wantsAlerts(s) && (s.sentAt ?? 0) < sentBefore)
          .sort((a, b) => (a[1].sentAt ?? 0) - (b[1].sentAt ?? 0))
          .slice(0, limit)
          .map(([id]) => id),
      );
    },
  };
}

export function runningLowPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): RunningLowStore {
  return {
    lowState: (userId) => run(async (db) => ((await db`select data from kart_running_low where user_id = ${userId}`)[0]?.data ?? {}) as LowState),
    changeLow: <T>(userId: string, change: (s: LowState) => { state: LowState; result: T }) =>
      run((db) =>
        db.begin(async (tx) => {
          await tx`insert into kart_running_low (user_id) values (${userId}) on conflict do nothing`;
          const [r] = await tx`select data from kart_running_low where user_id = ${userId} for update`;
          const { state, result } = change(r.data as LowState);
          await tx`update kart_running_low set data = ${tx.json(state as never)}, alerts = ${wantsAlerts(state)}, sent_at = ${state.sentAt ?? 0} where user_id = ${userId}`;
          return result;
        }),
      ) as Promise<T>,
    lowAlertUsers: (sentBefore, limit) =>
      run(async (db) => (await db`select user_id from kart_running_low where alerts and sent_at < ${sentBefore} order by sent_at limit ${limit}`).map((r) => String(r.user_id))),
  };
}
