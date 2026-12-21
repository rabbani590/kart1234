// Store in Postgres (Supabase). Used when DATABASE_URL (or POSTGRES_URL, which
// Vercel's Supabase integration sets) is present.
import postgres from "postgres";
import { products } from "@/lib/data/products";
import { SCHEMA_SQL } from "./schema";
import { seedData } from "./seed";
import { newId, OutOfStock, randomOrderId, type OrderRecord, type Store, type UserRecord, type WalletTxn } from "./types";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

const g = globalThis as unknown as { __kartSql?: Sql; __kartReady?: Promise<void> };

function sql(): Sql {
  if (!g.__kartSql) {
    const url = databaseUrl();
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    g.__kartSql = postgres(url, {
      // Supabase's transaction pooler (port 6543) can't keep prepared statements.
      prepare: false,
      max: process.env.VERCEL ? 1 : 5,
      idle_timeout: 20,
      connect_timeout: 15,
      ssl: local || /sslmode=disable/.test(url) ? false : "require",
      onnotice: () => {},
    });
  }
  return g.__kartSql;
}

// Tables and dummy data, once per server copy. An advisory lock keeps two
// cold-starting copies from doing it at the same time.
function ready(): Promise<void> {
  g.__kartReady ??= sql()
    .begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(735125)`;
      await tx.unsafe(SCHEMA_SQL);
      const [{ n }] = await tx`select count(*)::int as n from kart_stock`;
      if (n === 0) await seed(tx);
      else await addNewProducts(tx);
    })
    .then(() => undefined)
    .catch((e) => {
      g.__kartReady = undefined; // try again on the next request
      throw e;
    });
  return g.__kartReady;
}

async function seed(tx: Tx) {
  const s = seedData();
  for (const u of s.users) {
    await tx`insert into kart_users (id, phone, name, email, created_at, addresses, wallet)
      values (${u.id}, ${u.phone}, ${u.name ?? null}, ${u.email ?? null}, ${u.createdAt}, ${tx.json(u.addresses as never)}, ${u.wallet})
      on conflict do nothing`;
  }
  for (const t of s.txns) {
    await tx`insert into kart_wallet_txns (id, user_id, at, amount, note) values (${t.id}, ${t.userId}, ${t.at}, ${t.amount}, ${t.note}) on conflict do nothing`;
  }
  for (const o of s.orders) await insertOrder(tx, o);
  const rows = Object.entries(s.stock).map(([id, qty]) => ({ product_id: Number(id), qty }));
  await tx`insert into kart_stock ${tx(rows, "product_id", "qty")} on conflict do nothing`;
}

// Products added to the catalogue later get stock too.
async function addNewProducts(tx: Tx) {
  const have = new Set((await tx`select product_id from kart_stock`).map((r) => Number(r.product_id)));
  const stock = seedData().stock;
  const rows = products.filter((p) => !have.has(p.id)).map((p) => ({ product_id: p.id, qty: stock[p.id] ?? 0 }));
  if (rows.length) await tx`insert into kart_stock ${tx(rows, "product_id", "qty")} on conflict do nothing`;
}

function insertOrder(tx: Tx | Sql, o: OrderRecord) {
  const { userId, ...data } = o;
  return tx`insert into kart_orders (id, user_id, placed_at, cancelled_at, total, data)
    values (${o.id}, ${userId}, ${o.placedAt}, ${o.cancelledAt ?? null}, ${o.total}, ${tx.json(data as never)})
    on conflict do nothing returning id`;
}

type Row = Record<string, unknown>;

function toUser(r: Row): UserRecord {
  return {
    id: String(r.id),
    phone: String(r.phone),
    ...(r.name ? { name: String(r.name) } : {}),
    ...(r.email ? { email: String(r.email) } : {}),
    createdAt: Number(r.created_at),
    ...(r.last_login_at ? { lastLoginAt: Number(r.last_login_at) } : {}),
    addresses: (r.addresses as UserRecord["addresses"]) ?? [],
    wallet: Number(r.wallet),
  };
}

const toOrder = (r: Row): OrderRecord => ({ ...(r.data as OrderRecord), userId: String(r.user_id) });

async function run<T>(fn: (db: Sql) => Promise<T>): Promise<T> {
  await ready();
  return fn(sql());
}

export const postgresStore: Store = {
  kind: "postgres",
  counts: () =>
    run(async (db) => {
      const [r] = await db`select (select count(*) from kart_users)::int as users, (select count(*) from kart_orders)::int as orders`;
      return { users: r.users, orders: r.orders };
    }),
  findUser: (id) =>
    run(async (db) => {
      const [r] = await db`select * from kart_users where id = ${id}`;
      return r ? toUser(r) : null;
    }),
  loginPhone: (phone) =>
    run(async (db) => {
      const now = Date.now();
      // xmax = 0 means the row was just inserted (a new customer).
      const [r] = await db`insert into kart_users (id, phone, created_at, last_login_at)
        values (${newId("usr")}, ${phone}, ${now}, ${now})
        on conflict (phone) do update set last_login_at = excluded.last_login_at
        returning *, (xmax = 0) as is_new`;
      return { user: toUser(r), isNew: !!r.is_new };
    }),
  updateUser: (id, patch) =>
    run(async (db) => {
      const [r] = await db`update kart_users set
        name  = case when ${patch.name !== undefined} then ${patch.name ?? null} else name end,
        email = case when ${patch.email !== undefined} then ${patch.email ?? null} else email end
        where id = ${id} returning *`;
      if (!r) throw new Error("user not found");
      return toUser(r);
    }),
  changeAddresses: (userId, fn) =>
    run((db) =>
      db.begin(async (tx) => {
        const [r] = await tx`select addresses from kart_users where id = ${userId} for update`;
        if (!r) throw new Error("user not found");
        const { list, result } = fn(r.addresses ?? []);
        await tx`update kart_users set addresses = ${tx.json(list as never)} where id = ${userId}`;
        return result;
      }),
    ) as never,
  wallet: (userId) =>
    run(async (db) => {
      const [u] = await db`select wallet from kart_users where id = ${userId}`;
      const rows = await db`select id, at, amount, note from kart_wallet_txns where user_id = ${userId} order by at desc limit 100`;
      return {
        balance: Number(u?.wallet ?? 0),
        transactions: rows.map((t): WalletTxn => ({ id: t.id, at: Number(t.at), amount: Number(t.amount), note: t.note })),
      };
    }),
  stock: (ids) =>
    run(async (db) => {
      const rows = ids ? await db`select product_id, qty from kart_stock where product_id = any(${ids})` : await db`select product_id, qty from kart_stock`;
      const out: Record<number, number> = {};
      if (ids) for (const id of ids) out[id] = 0;
      for (const r of rows) out[Number(r.product_id)] = Number(r.qty);
      return out;
    }),
  ordersSince: (ms) => run(async (db) => (await db`select * from kart_orders where placed_at >= ${ms} order by placed_at desc`).map(toOrder)),
  listOrders: (userId, limit) =>
    run(async (db) => (await db`select * from kart_orders where user_id = ${userId} order by placed_at desc limit ${limit}`).map(toOrder)),
  getOrder: (userId, id) =>
    run(async (db) => {
      const [r] = await db`select * from kart_orders where id = ${id} and user_id = ${userId}`;
      return r ? toOrder(r) : null;
    }),
  createOrder: (items, make) =>
    run((db) =>
      db.begin(async (tx) => {
        const ids = Object.keys(items).map(Number).sort((a, b) => a - b); // fixed order avoids deadlocks
        const rows = await tx`select product_id, qty from kart_stock where product_id = any(${ids}) order by product_id for update`;
        const have = new Map(rows.map((r) => [Number(r.product_id), Number(r.qty)]));
        const short = ids.map((id) => ({ productId: id, wanted: items[id], available: have.get(id) ?? 0 })).filter((x) => x.available < x.wanted);
        if (short.length) throw new OutOfStock(short);
        for (const id of ids) await tx`update kart_stock set qty = qty - ${items[id]} where product_id = ${id}`;
        for (let i = 0; i < 10; i++) {
          const order = make(randomOrderId());
          const saved = await insertOrder(tx, order);
          if (saved.length) return order;
        }
        throw new Error("could not pick an order number");
      }),
    ) as never,
  cancelOrder: (userId, id, decide) =>
    run((db) =>
      db.begin(async (tx) => {
        const [r] = await tx`select * from kart_orders where id = ${id} and user_id = ${userId} for update`;
        if (!r) return null;
        const { order, refund } = decide(toOrder(r));
        const { userId: _u, ...data } = order;
        void _u;
        await tx`update kart_orders set cancelled_at = ${order.cancelledAt ?? null}, data = ${tx.json(data as never)} where id = ${id}`;
        for (const l of order.lines) {
          await tx`insert into kart_stock (product_id, qty) values (${l.productId}, ${l.qty})
            on conflict (product_id) do update set qty = kart_stock.qty + excluded.qty`;
        }
        if (refund) {
          await tx`update kart_users set wallet = wallet + ${refund} where id = ${userId}`;
          await tx`insert into kart_wallet_txns (id, user_id, at, amount, note)
            values (${newId("wt")}, ${userId}, ${order.cancelledAt ?? Date.now()}, ${refund}, ${`Refund for cancelled order #${order.id}`})`;
        }
        return order;
      }),
    ) as never,
  reset: () =>
    run(async (db) => {
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(735125)`;
        await tx`truncate kart_wallet_txns, kart_orders, kart_stock, kart_users`;
        await seed(tx);
      });
    }),
};
