// Delivery riders in Postgres.
import type postgres from "postgres";
import { toOrder } from "./accounts-postgres";
import type { RiderRecord, RidersStore } from "./rider-types";

type Sql = postgres.Sql;

// Runs right after ACCOUNTS_SQL.
export const RIDERS_SQL = `
create table if not exists kart_riders (
  id   text primary key,
  data jsonb not null
);
create index if not exists kart_orders_rider on kart_orders ((data->'dispatch'->>'riderId'), placed_at desc);

alter table kart_riders enable row level security;
`;

export function ridersPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): RidersStore {
  return {
    riders: () => run(async (db) => (await db`select data from kart_riders order by id`).map((r) => r.data as RiderRecord)),
    rider: (id) =>
      run(async (db) => {
        const [r] = await db`select data from kart_riders where id = ${id}`;
        return r ? (r.data as RiderRecord) : null;
      }),
    addRider: (r) =>
      run(async (db) => (await db`insert into kart_riders (id, data) values (${r.id}, ${db.json(r as never)}) on conflict do nothing returning id`).length > 0),
    changeRider: (id, fn) =>
      run((db) =>
        db.begin(async (tx) => {
          const [r] = await tx`select data from kart_riders where id = ${id} for update`;
          if (!r) return null;
          const next = fn(r.data as RiderRecord);
          await tx`update kart_riders set data = ${tx.json(next as never)} where id = ${id}`;
          return next;
        }),
      ) as Promise<RiderRecord | null>,
    riderOrders: (riderId, { state, since = 0, limit, offset = 0 }) =>
      run(async (db) => {
        const mine = db`data->'dispatch'->>'riderId' = ${riderId} and cancelled_at is null`;
        const rows =
          state === "open"
            ? await db`select * from kart_orders where ${mine} and data->>'storeStatus' <> 'delivered' order by placed_at desc limit ${limit} offset ${offset}`
            : await db`select * from kart_orders where ${mine} and data->>'storeStatus' = 'delivered'
                and (data->'fulfilment'->>'deliveredAt')::bigint >= ${since}
                order by (data->'fulfilment'->>'deliveredAt')::bigint desc limit ${limit} offset ${offset}`;
        return rows.map(toOrder);
      }),
    riderTrips: (riderId) =>
      run(async (db) => {
        const rows = await db`select data->'fulfilment'->>'deliveredAt' as at, data->'dispatch'->>'payout' as pay, data->>'tip' as tip, data->'dispatch'->>'km' as km
          from kart_orders where data->'dispatch'->>'riderId' = ${riderId} and cancelled_at is null and data->>'storeStatus' = 'delivered'
          order by (data->'fulfilment'->>'deliveredAt')::bigint`;
        return rows.map((r) => ({ at: Number(r.at), pay: Number(r.pay), tip: Number(r.tip ?? 0), km: Number(r.km) }));
      }),
    riderCash: (riderId) =>
      run(async (db) => {
        const [r] = await db`select coalesce(sum((data->'dispatch'->'collected'->>'amount')::int), 0)::int as n from kart_orders
          where data->'dispatch'->>'riderId' = ${riderId} and data->'dispatch'->'collected'->>'method' = 'cash'`;
        return Number(r.n);
      }),
  };
}
