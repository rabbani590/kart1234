// Store in Postgres (Supabase). Used when DATABASE_URL (or POSTGRES_URL, which
// Vercel's Supabase integration sets) is present.
import { createHash } from "node:crypto";
import postgres from "postgres";
import { products } from "@/lib/data/products";
import { baseId } from "@/lib/shops";
import { SAMPLE_DATA } from "@/lib/sample-data";
import { accountsPostgres, addKhataPayment, checkCharge, deleteAccounts, khataOf, moveWallet, takeCharge } from "./accounts-postgres";
import { ACCOUNTS_SQL } from "./accounts-schema";
import { REVIEWS_SQL, reviewsPostgres } from "./reviews-postgres";
import { complaintsPostgres, COMPLAINTS_SQL } from "./complaints-postgres";
import { deleteReferrals, OPS_SQL, opsPostgres } from "./ops-postgres";
import { PARTNERS_SQL, partnersPostgres } from "./partners-postgres";
import { RIDERS_SQL, ridersPostgres } from "./riders-postgres";
import { PAYMENTS_SQL, paymentsPostgres } from "./payments";
import { SCHEMA_SQL } from "./schema";
import { TRIES_SQL, triesPostgres } from "./tries-postgres";
import { deleteRunningLow, runningLowPostgres, RUNNING_LOW_SQL } from "./running-low";
import { deleteRepeats, REPEATS_SQL, repeatsPostgres } from "./repeats";
import { deleteIdentities, identitiesPostgres, IDENTITIES_SQL } from "./identities";
import { SAMPLE_TXN_ID, SAMPLE_USER_IDS, sampleFix } from "./sample";
import { seedData } from "./seed";
import {
  newId,
  MAIN_STORE,
  OutOfStock,
  storeIdOf,
  randomOrderId,
  type AppNotification,
  type CounterBill,
  type Device,
  type OrderRecord,
  type Store,
  type UserRecord,
  type WaChat,
  type WalletTxn,
  deletedPhone,
  scrubOrder,
} from "./types";

/** Every table. A backup carries this along, so it can be put back into an empty database. */
const TABLES_SQL = [SCHEMA_SQL, ACCOUNTS_SQL, RIDERS_SQL, PAYMENTS_SQL, REVIEWS_SQL, PARTNERS_SQL, COMPLAINTS_SQL, OPS_SQL, TRIES_SQL, IDENTITIES_SQL, REPEATS_SQL, RUNNING_LOW_SQL];

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

/**
 * On Vercel every server copy keeps its own connection, also while it is frozen. Supabase's
 * session pooler (port 5432) runs out of places that way, so use its transaction pooler
 * (same address and login, port 6543), which only holds a place during a query.
 */
export function databaseUrl() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  return process.env.VERCEL ? url.replace(/(\.pooler\.supabase\.com):5432\b/, "$1:6543") : url;
}

/** For /api/health: how the server connects and what last went wrong (no secrets). */
export function databaseInfo() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  const port = /:(\d+)(?:\/|\?|$)/.exec(url.split("@").pop() ?? "")?.[1] ?? "5432";
  return { via: /\.pooler\.supabase\.com/.test(url) ? "pooler" : "direct", port: Number(port), lastProblem: g.__kartProblem ?? null };
}

const g = globalThis as unknown as { __kartSql?: Sql; __kartReady?: Promise<void>; __kartUsedAt?: number; __kartProblem?: { at: string; code: string } };

// Per server copy. Supabase's small plans take 200 connections through the pooler, so 30 copies fit.
const MAX_CONNECTIONS = 6;

function options(url: string) {
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return {
    // Supabase's transaction pooler (port 6543) can't keep prepared statements.
    prepare: false,
    max: MAX_CONNECTIONS,
    idle_timeout: 20,
    connect_timeout: 5,
    ssl: local || /sslmode=disable/.test(url) ? false : "require",
    onnotice: () => {},
  } satisfies postgres.Options<Record<string, never>>;
}

function sql(): Sql {
  if (!g.__kartSql) {
    const url = databaseUrl();
    g.__kartSql = postgres(url, options(url));
  }
  return g.__kartSql;
}

/** For a backup: the tables to make, and a connection of its own, so a long read never holds up customers. Close it when done. */
export async function backupConnection() {
  await work(async () => undefined); // makes sure the tables are there
  const url = databaseUrl();
  const db = postgres(url, { ...options(url), max: 1 });
  return { db, tables: TABLES_SQL };
}

// What setUp() leaves behind. It is noted in the database once done, so later server copies
// skip the setup: its locks made every one of them wait right after a new version went live.
const SETUP_KEY = "setup";
// The number goes up when setUp() itself changes.
const setupVersion = () =>
  createHash("sha256").update(JSON.stringify([3, ...TABLES_SQL, products.map((p) => p.id), SAMPLE_DATA])).digest("hex").slice(0, 16);

async function isSetUp() {
  try {
    const [r] = await sql()`select value from kart_docs where key = ${SETUP_KEY}`;
    return r?.value === setupVersion();
  } catch (e) {
    if ((e as { code?: string }).code === "42P01") return false; // no tables yet
    throw e;
  }
}

// Tables and first data. An advisory lock keeps two cold-starting copies from doing it at the same time.
async function setUp() {
  await sql().begin(async (tx) => {
    // Vercel can freeze a server copy halfway: don't let it hold everyone else up.
    await tx`set local idle_in_transaction_session_timeout = '15s'`;
    await tx`set local lock_timeout = '20s'`;
    await tx`select pg_advisory_xact_lock(735125)`;
    for (const tables of TABLES_SQL) await tx.unsafe(tables);
    const [{ n }] = await tx`select count(*)::int as n from kart_stock`;
    if (n === 0) await seed(tx);
    else await addNewProducts(tx);
    if (!SAMPLE_DATA) await removeSamples(tx);
    // Accounts deleted on 2026-12-22 could leave the map point of the house in their old orders.
    await tx`update kart_orders set data = data - 'spot' where data->>'address' = 'Deleted customer' and data ? 'spot'`;
    await tx`insert into kart_docs (key, value, updated_at) values (${SETUP_KEY}, ${tx.json(setupVersion())}, ${Date.now()})
      on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at`;
  });
}

function ready(): Promise<void> {
  g.__kartReady ??= isSetUp()
    .then((done) => (done ? undefined : setUp()))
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
  if (rows.length) await tx`insert into kart_stock ${tx(rows, "product_id", "qty")} on conflict do nothing`;
}

/**
 * The live database was filled with invented customers and orders when it was new (Basha asked
 * to remove them, 2026-12-22). A sample login someone really used keeps what they added.
 */
async function removeSamples(tx: Tx) {
  // Shelf counts of the sample products, which are not on sale here.
  await tx`delete from kart_stock where product_id = any(${products.map((p) => p.id)})`;
  for (const r of await tx`select * from kart_users where id = any(${SAMPLE_USER_IDS}) for update`) {
    const id = String(r.id);
    const all = (await tx`select * from kart_orders where user_id = ${id}`).map(toOrder);
    const [x] = await tx`select
      exists (select 1 from kart_wallet_txns where id = ${SAMPLE_TXN_ID} and user_id = ${id}) as welcome,
      exists (select 1 from kart_wallet_txns where id <> ${SAMPLE_TXN_ID} and user_id = ${id})
        or exists (select 1 from kart_khata where user_id = ${id})
        or exists (select 1 from kart_khata_payments where user_id = ${id})
        or exists (select 1 from kart_families where owner_id = ${id})
        or exists (select 1 from kart_family_members where user_id = ${id})
        or exists (select 1 from kart_regular_lists where user_id = ${id})
        or exists (select 1 from kart_devices where user_id = ${id}) as used`;
    const fix = sampleFix({ user: toUser(r), orders: all, hasWelcomeMoney: x.welcome, used: x.used });
    if (!fix) continue;
    const { after, orders } = fix;
    await tx`delete from kart_orders where user_id = ${id} and id = any(${orders.map((o) => o.id)})`;
    await tx`delete from kart_wallet_txns where user_id = ${id} and id = ${SAMPLE_TXN_ID}`;
    if (after) {
      await tx`update kart_users set name = ${after.name ?? null}, email = ${after.email ?? null},
        addresses = ${tx.json(after.addresses as never)}, wallet = ${after.wallet} where id = ${id}`;
    } else await tx`delete from kart_users where id = ${id}`;
    console.info(`[pakkinti-basket] removed sample data of ${id}: ${orders.length} orders, login ${after ? "kept" : "removed"}`);
  }
}

// Products added to the catalogue later get stock too.
async function addNewProducts(tx: Tx) {
  const have = new Set((await tx`select product_id from kart_stock`).map((r) => Number(r.product_id)));
  const stock = seedData().stock;
  const rows = products.filter((p) => !have.has(p.id) && p.id in stock).map((p) => ({ product_id: p.id, qty: stock[p.id] }));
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
    ...(r.logins_from ? { loginsFrom: Number(r.logins_from) } : {}),
    addresses: (r.addresses as UserRecord["addresses"]) ?? [],
    wallet: Number(r.wallet),
  };
}

const toDevice = (r: Row): Device => ({
  token: String(r.token),
  userId: String(r.user_id),
  platform: r.platform as Device["platform"],
  lang: r.lang as Device["lang"],
  offers: !!r.offers,
  ...(r.app_version ? { appVersion: String(r.app_version) } : {}),
  updatedAt: Number(r.updated_at),
});

const toOrder = (r: Row): OrderRecord => ({ ...(r.data as OrderRecord), userId: String(r.user_id) });

// Vercel freezes a server copy between requests, and its connection can be dead when it wakes up.
// A query on a dead connection gets no answer and no error, and everyone after it waits too.
const PING_AFTER_MS = 5_000;
const PING_MS = 2_500;
const STUCK_MS = 20_000;

function dropConnection(db: Sql) {
  if (g.__kartSql === db) {
    g.__kartSql = undefined;
    g.__kartReady = undefined;
    g.__kartUsedAt = undefined;
  }
  void db.end({ timeout: 0 }).catch(() => {});
}

/** Gives up on the connection when there is no answer in time, so the next request gets a new one. */
async function inTime<T>(db: Sql, ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`database gave no answer in ${ms} ms`));
      dropConnection(db);
    }, ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

function note(e: unknown) {
  const code = (e as { code?: string }).code ?? (e instanceof Error && /no answer/.test(e.message) ? "NO_ANSWER" : "");
  if (!code) return; // not the database's: "out of stock", for example
  g.__kartProblem = { at: new Date().toISOString(), code };
}

// A connection that answers. Only this check is tried again: it changes nothing in the database.
const CONNECT_TRIES = 4;
const CONNECT_MS = 5_500;

async function connected(): Promise<Sql> {
  for (let i = 1; ; i++) {
    const db = sql();
    const fresh = !g.__kartUsedAt;
    try {
      await inTime(db, fresh ? CONNECT_MS : PING_MS, db`select 1`.then(() => undefined));
      return db;
    } catch (e) {
      note(e);
      dropConnection(db);
      if (i === CONNECT_TRIES) throw e;
    }
  }
}

let checking: Promise<Sql> | undefined;

// One job per connection. With more jobs than connections, postgres.js sends the next query before
// the last one is answered, and Supabase's transaction pooler then sometimes never answers.
let free = MAX_CONNECTIONS;
const waiting: (() => void)[] = [];

async function inTurn<T>(job: () => Promise<T>): Promise<T> {
  if (free > 0) free--;
  else await new Promise<void>((go) => waiting.push(go));
  try {
    return await job();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else free++;
  }
}

const run = <T>(fn: (db: Sql) => Promise<T>): Promise<T> => inTurn(() => work(fn));

async function work<T>(fn: (db: Sql) => Promise<T>): Promise<T> {
  let db = g.__kartSql;
  if (!db || !g.__kartUsedAt || Date.now() - g.__kartUsedAt > PING_AFTER_MS) {
    // One check is enough for requests that come together.
    checking ??= connected()
      .then((c) => ((g.__kartUsedAt = Date.now()), c))
      .finally(() => (checking = undefined));
    db = await checking;
  }
  await inTime(db, 40_000, ready());
  const r = await inTime(db, STUCK_MS, fn(db)).catch((e) => {
    note(e);
    throw e;
  });
  g.__kartUsedAt = Date.now();
  return r;
}

// Many customers at once ask for the same few things (settings, stores, the whole stock). Whoever asks
// while the same question is still waiting for its answer gets that answer too. Nothing is kept
// afterwards, so an answer is at most as old as its question. Saving a document makes the next reader ask anew.
const asking = new Map<string, Promise<unknown>>();

async function together<T>(key: string, ask: () => Promise<T>): Promise<T> {
  const same = asking.get(key) as Promise<T> | undefined;
  if (same) return structuredClone(await same); // callers may change what they get
  const mine = ask();
  asking.set(key, mine);
  try {
    return structuredClone(await mine);
  } finally {
    if (asking.get(key) === mine) asking.delete(key);
  }
}

export const postgresStore: Store = {
  kind: "postgres",
  ...accountsPostgres(run),
  ...ridersPostgres(run),
  ...paymentsPostgres(run),
  ...reviewsPostgres(run),
  ...partnersPostgres(run),
  ...complaintsPostgres(run),
  ...opsPostgres(run),
  ...triesPostgres(run),
  ...identitiesPostgres(run, toUser),
  ...runningLowPostgres(run),
  ...repeatsPostgres(run),
  counts: () =>
    run(async (db) => {
      const [r] = await db`select (select count(*) from kart_users)::int as users, (select count(*) from kart_orders)::int as orders`;
      return { users: r.users, orders: r.orders };
    }),
  findUser: (id) =>
    run(async (db) => {
      const [r] = await db`select * from kart_users where id = ${id} and phone not like 'deleted:%'`;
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
  stock: (ids, storeId) =>
    together(`stock ${storeId ?? MAIN_STORE} ${ids?.join() ?? "all"}`, () => run(async (db) => {
      const other = storeId && storeId !== MAIN_STORE;
      const rows = other
        ? ids
          ? await db`select product_id, qty from kart_store_stock where store_id = ${storeId} and product_id = any(${ids})`
          : await db`select product_id, qty from kart_store_stock where store_id = ${storeId}`
        : ids
          ? await db`select product_id, qty from kart_stock where product_id = any(${ids})`
          : await db`select product_id, qty from kart_stock`;
      const out: Record<number, number> = {};
      if (ids) for (const id of ids) out[id] = 0;
      for (const r of rows) out[Number(r.product_id)] = Number(r.qty);
      return out;
    })),
  ordersSince: (ms) => run(async (db) => (await db`select * from kart_orders where placed_at >= ${ms} order by placed_at desc`).map(toOrder)),
  recentOrderTimes: (since, limit) =>
    // To the nearest 10 seconds, so that requests at the same time ask the same question.
    together(`recent ${Math.floor(since / 10_000)} ${limit}`, () => run(async (db) => (await db`select placed_at from kart_orders where placed_at >= ${since} and cancelled_at is null and not data ? 'repeat' order by placed_at desc limit ${limit}`).map((r) => Number(r.placed_at)))),
  listOrders: (userId, limit) =>
    run(async (db) => (await db`select * from kart_orders where user_id = ${userId} order by placed_at desc limit ${limit}`).map(toOrder)),
  getOrder: (userId, id) =>
    run(async (db) => {
      const [r] = await db`select * from kart_orders where id = ${id} and user_id = ${userId}`;
      return r ? toOrder(r) : null;
    }),
  findOrder: (id) =>
    run(async (db) => {
      const [r] = await db`select * from kart_orders where id = ${id}`;
      return r ? toOrder(r) : null;
    }),
  createOrder: (items, make, charge, storeId) =>
    run((db) =>
      db.begin(async (tx) => {
        const ids = Object.keys(items).map(Number).sort((a, b) => a - b); // fixed order avoids deadlocks
        const other = storeId && storeId !== MAIN_STORE;
        const rows = other
          ? await tx`select product_id, qty from kart_store_stock where store_id = ${storeId} and product_id = any(${ids}) order by product_id for update`
          : await tx`select product_id, qty from kart_stock where product_id = any(${ids}) order by product_id for update`;
        const have = new Map(rows.map((r) => [Number(r.product_id), Number(r.qty)]));
        const short = ids.map((id) => ({ productId: id, wanted: items[id], available: have.get(id) ?? 0 })).filter((x) => x.available < x.wanted);
        if (short.length) throw new OutOfStock(short);
        for (const id of ids) {
          if (other) await tx`update kart_store_stock set qty = qty - ${items[id]} where store_id = ${storeId} and product_id = ${id}`;
          else await tx`update kart_stock set qty = qty - ${items[id]} where product_id = ${id}`;
        }
        if (charge) await checkCharge(tx, charge);
        for (let i = 0; i < 10; i++) {
          const order = make(randomOrderId());
          const saved = await insertOrder(tx, order);
          if (!saved.length) continue;
          if (charge) await takeCharge(tx, charge, order.id);
          return order;
        }
        throw new Error("could not pick an order number");
      }),
    ) as never,
  changeOrder: (id, userId, decide) =>
    run((db) =>
      db.begin(async (tx) => {
        const [r] = userId
          ? await tx`select * from kart_orders where id = ${id} and user_id = ${userId} for update`
          : await tx`select * from kart_orders where id = ${id} for update`;
        if (!r) return null;
        const { order, refund = 0, refundTo = "wallet", refundNote = `Refund for cancelled order #${id}`, restock = false } = decide(toOrder(r));
        const { userId: owner, ...data } = order;
        await tx`update kart_orders set cancelled_at = ${order.cancelledAt ?? null}, total = ${order.total}, data = ${tx.json(data as never)} where id = ${id}`;
        if (restock) {
          const shop = storeIdOf(order);
          for (const l of order.lines.filter((x) => !x.unstocked).map((x) => ({ productId: baseId(x.productId), qty: x.qty })).sort((a, b) => a.productId - b.productId)) {
            if (shop !== MAIN_STORE) {
              await tx`insert into kart_store_stock (store_id, product_id, qty) values (${shop}, ${l.productId}, ${l.qty})
                on conflict (store_id, product_id) do update set qty = kart_store_stock.qty + excluded.qty`;
            } else {
              await tx`insert into kart_stock (product_id, qty) values (${l.productId}, ${l.qty})
                on conflict (product_id) do update set qty = kart_stock.qty + excluded.qty`;
            }
          }
        }
        if (refund && refundTo === "khata") {
          await addKhataPayment(tx, owner, { id: newId("kp"), amount: refund, at: Date.now(), method: refundNote, by: "store" });
        } else if (refund) {
          // A family pays from the owner's wallet; if that account is gone, the customer gets the money.
          const [w] = await tx`select id from kart_users where id = ${order.walletUserId ?? owner} and phone <> ${deletedPhone(order.walletUserId ?? owner)}`;
          await moveWallet(tx, w ? String(w.id) : owner, refund, refundNote);
        }
        return order;
      }),
    ) as never,
  allOrders: ({ limit, offset, status, since, storeId }) =>
    run(async (db) => {
      // Same rule as statusOf(): cancelled wins, old orders without a status count as delivered.
      const st = db`(case when cancelled_at is not null then 'cancelled' else coalesce(data->>'storeStatus', 'delivered') end)`;
      const where = db`where placed_at >= ${since ?? 0}
        ${status === "open" ? db`and ${st} not in ('delivered', 'cancelled')` : status ? db`and ${st} = ${status}` : db``}
        ${storeId ? db`and coalesce(data->>'storeId', ${MAIN_STORE}) = ${storeId}` : db``}`;
      const rows = await db`select * from kart_orders ${where} order by placed_at desc limit ${limit} offset ${offset}`;
      const [{ n }] = await db`select count(*)::int as n from kart_orders ${where}`;
      return { orders: rows.map(toOrder), total: n };
    }),
  deliveredOf: (storeId) =>
    run(async (db) =>
      (await db`select user_id, data - '{lines,address,contact,rider,shop,forOther}'::text[] as data from kart_orders
        where coalesce(data->>'storeId', ${MAIN_STORE}) = ${storeId} and cancelled_at is null and coalesce(data->>'storeStatus', 'delivered') = 'delivered'`).map(toOrder),
    ),
  createCounterBill: (make) =>
    run((db) =>
      db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(735126)`; // one bill number at a time
        const [{ n }] = await tx`select count(*)::int as n from kart_counter_bills`;
        const bill = make(`B-${String(n + 1).padStart(4, "0")}`);
        for (const l of bill.lines) {
          await tx`update kart_stock set qty = greatest(0, qty - ${l.qty}) where product_id = ${l.productId}`;
        }
        await tx`insert into kart_counter_bills (id, at, total, data) values (${bill.id}, ${bill.at}, ${bill.total}, ${tx.json(bill as never)})`;
        return bill;
      }),
    ) as never,
  couponUses: () =>
    run(async (db) =>
      Object.fromEntries(
        (
          await db`select data->>'coupon' as code, count(*)::int as uses, coalesce(sum((data->>'discount')::int), 0)::int as discount
            from kart_orders where data->>'coupon' is not null and cancelled_at is null group by 1`
        ).map((r) => [r.code, { uses: r.uses, discount: r.discount }]),
      ),
    ),
  counterBills: ({ since, until, limit }) =>
    run(async (db) =>
      (
        await db`select data from kart_counter_bills where at >= ${since ?? 0} and at < ${until ?? Number.MAX_SAFE_INTEGER}
          order by at desc limit ${limit}`
      ).map((r) => r.data as CounterBill),
    ),
  setStock: (productId, qty, storeId) =>
    run(async (db) => {
      if (storeId && storeId !== MAIN_STORE) {
        await db`insert into kart_store_stock (store_id, product_id, qty) values (${storeId}, ${productId}, ${Math.max(0, qty)})
          on conflict (store_id, product_id) do update set qty = excluded.qty`;
        return;
      }
      await db`insert into kart_stock (product_id, qty) values (${productId}, ${Math.max(0, qty)})
        on conflict (product_id) do update set qty = excluded.qty`;
    }),
  addStock: (productId, units, storeId) =>
    run(async (db) => {
      if (storeId && storeId !== MAIN_STORE) {
        await db`insert into kart_store_stock (store_id, product_id, qty) values (${storeId}, ${productId}, ${Math.max(0, units)})
          on conflict (store_id, product_id) do update set qty = greatest(0, kart_store_stock.qty + ${units}::int)`;
        return;
      }
      await db`insert into kart_stock (product_id, qty) values (${productId}, ${Math.max(0, units)})
        on conflict (product_id) do update set qty = greatest(0, kart_stock.qty + ${units}::int)`;
    }),
  listUsers: ({ search, limit, offset }) =>
    run(async (db) => {
      const q = search?.trim() ? `%${search.trim().toLowerCase()}%` : null;
      const where = q ? db`where phone not like 'deleted:%' and (phone like ${q} or lower(coalesce(name, '')) like ${q})` : db`where phone not like 'deleted:%'`;
      const rows = await db`select * from kart_users ${where} order by created_at desc limit ${limit} offset ${offset}`;
      const [{ n }] = await db`select count(*)::int as n from kart_users ${where}`;
      return { users: rows.map(toUser), total: n };
    }),
  findUserByPhone: (phone) =>
    run(async (db) => {
      const [r] = await db`select * from kart_users where phone = ${phone}`;
      return r ? toUser(r) : null;
    }),
  deleteUser: (id, check) =>
    run((db) =>
      db.begin(async (tx) => {
        const [r] = await tx`select * from kart_users where id = ${id} for update`;
        if (!r) throw new Error("user not found");
        const orders = (await tx`select * from kart_orders where user_id = ${id} for update`).map(toOrder);
        check?.(toUser(r), orders, await khataOf(tx, id));
        for (const o of orders) {
          const { userId: _u, ...data } = scrubOrder(o);
          void _u;
          await tx`update kart_orders set data = ${tx.json(data as never)} where id = ${o.id}`;
        }
        // The stars stay; the name and the words go.
        await tx`update kart_reviews set comment = null, name = null where user_id = ${id}`;
        await tx`delete from kart_wallet_txns where user_id = ${id}`;
        await deleteAccounts(tx, id);
        await tx`update kart_payments set data = data - 'order' where user_id = ${id}`; // the address
        await deleteReferrals(tx, id);
        await deleteIdentities(tx, id);
        await deleteRunningLow(tx, id);
        await deleteRepeats(tx, id);
        await tx`delete from kart_devices where user_id = ${id}`;
        await tx`delete from kart_notifications where user_id = ${id}`;
        await tx`delete from kart_complaints where user_id = ${id}`;
        await tx`delete from kart_files where owner = ${`user:${id}`}`;
        // Counter bills may carry the phone number the cashier typed in.
        await tx`update kart_counter_bills set data = data - 'customer'
          where regexp_replace(data->>'customer', '[^0-9]', '', 'g') like ${`%${r.phone}`}`;
        // WhatsApp chats hold the cart and address; they are found by phone number.
        const numbers = [String(r.phone), `91${r.phone}`];
        await tx`delete from kart_wa_chats where id = any(${numbers}) or phone = any(${numbers})`;
        await tx`update kart_users set phone = ${deletedPhone(id)}, name = null, email = null, last_login_at = null,
          addresses = '[]'::jsonb, wallet = 0 where id = ${id}`;
      }),
    ) as never,
  getDoc: <T>(key: string) =>
    together(`doc ${key}`, () =>
      run(async (db) => {
        const [r] = await db`select value from kart_docs where key = ${key}`;
        return r ? (r.value as T) : null;
      }),
    ),
  setDoc: async (key, value) => {
    await run(async (db) => {
      await db`insert into kart_docs (key, value, updated_at) values (${key}, ${db.json(value as never)}, ${Date.now()})
        on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at`;
    });
    asking.delete(`doc ${key}`);
  },
  updateDoc: <T, R>(key: string, change: (current: T | null) => { value: T; result: R }) =>
    run(async (db) => {
      const out = await db.begin(async (tx) => {
        // One change at a time per document, also before its row exists.
        await tx`select pg_advisory_xact_lock(735127, hashtext(${key}))`;
        const [r] = await tx`select value from kart_docs where key = ${key}`;
        const { value, result } = change(r ? (r.value as T) : null);
        await tx`insert into kart_docs (key, value, updated_at) values (${key}, ${tx.json(value as never)}, ${Date.now()})
          on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at`;
        return { result };
      });
      asking.delete(`doc ${key}`);
      return out.result as R;
    }),
  saveDevice: (d) =>
    run(async (db) => {
      await db`insert into kart_devices (token, user_id, platform, lang, offers, app_version, updated_at)
        values (${d.token}, ${d.userId}, ${d.platform}, ${d.lang}, ${d.offers}, ${d.appVersion ?? null}, ${d.updatedAt})
        on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, lang = excluded.lang,
          offers = excluded.offers, app_version = excluded.app_version, updated_at = excluded.updated_at`;
    }),
  removeDevice: (userId, token) =>
    run(async (db) => {
      await db`delete from kart_devices where token = ${token} and user_id = ${userId}`;
    }),
  devicesOf: (userId) =>
    run(async (db) =>
      (await db`select * from kart_devices where user_id = ${userId}`).map(toDevice)),
  addNotification: (n) =>
    run(async (db) => {
      await db`insert into kart_notifications (id, user_id, at, kind, title, body, title_te, body_te, order_id, complaint_id, read)
        values (${n.id}, ${n.userId}, ${n.at}, ${n.kind}, ${n.title}, ${n.body}, ${n.titleTe ?? null}, ${n.bodyTe ?? null}, ${n.orderId ?? null}, ${n.complaintId ?? null}, ${n.read})`;
    }),
  notifications: (userId, limit, before = Number.MAX_SAFE_INTEGER) =>
    run(async (db) =>
      (await db`select * from kart_notifications where user_id = ${userId} and at < ${before} order by at desc limit ${limit}`).map(
        (r): AppNotification => ({
          id: r.id,
          userId: r.user_id,
          at: Number(r.at),
          kind: r.kind,
          title: r.title,
          body: r.body,
          ...(r.title_te ? { titleTe: r.title_te } : {}),
          ...(r.body_te ? { bodyTe: r.body_te } : {}),
          ...(r.order_id ? { orderId: r.order_id } : {}),
          ...(r.complaint_id ? { complaintId: r.complaint_id } : {}),
          read: r.read,
        }),
      ),
    ),
  unreadCount: (userId) =>
    run(async (db) => (await db`select count(*)::int as n from kart_notifications where user_id = ${userId} and not read`)[0].n),
  addNotificationToAll: (n) =>
    run(async (db) => {
      const rows = await db`insert into kart_notifications (id, user_id, at, kind, title, body, title_te, body_te)
        select ${newId("ntf")} || '_' || id, id, ${n.at}::bigint, ${n.kind}, ${n.title}, ${n.body}, ${n.titleTe ?? null}, ${n.bodyTe ?? null}
        from kart_users where phone not like 'deleted:%'`;
      return rows.count;
    }),
  offerDevices: () => run(async (db) => (await db`select * from kart_devices where offers`).map(toDevice)),
  markRead: (userId, ids) =>
    run(async (db) => {
      if (ids === "all") await db`update kart_notifications set read = true where user_id = ${userId}`;
      else if (ids.length) await db`update kart_notifications set read = true where user_id = ${userId} and id = any(${ids})`;
    }),
  claimChat: (id, lease) =>
    run(async (db) => {
      const [r] = await db`insert into kart_wa_chats (id, busy_until) values (${id}, ${lease})
        on conflict (id) do update set busy_until = excluded.busy_until where kart_wa_chats.busy_until < ${Date.now()}
        returning data`;
      return r ? { chat: (r.data as WaChat | null) ?? null } : "busy";
    }),
  saveChat: (id, lease, chat, release) =>
    run(async (db) => {
      await db`update kart_wa_chats set data = ${db.json(chat as never)}, phone = ${chat.phone ?? id}, updated_at = ${Date.now()},
        busy_until = ${release ? 0 : lease} where id = ${id} and busy_until = ${lease}`;
    }),
  reset: () =>
    run(async (db) => {
      await db.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(735125)`;
        await tx`truncate kart_running_low, kart_repeats, kart_identities, kart_passwords, kart_complaints, kart_changes, kart_referral_codes, kart_referrals, kart_applications, kart_files, kart_payments, kart_limits, kart_reviews, kart_counter_bills, kart_riders, kart_wa_chats, kart_khata, kart_khata_payments, kart_families, kart_family_members, kart_regular_lists, kart_notifications, kart_devices, kart_docs, kart_wallet_txns, kart_orders, kart_stock, kart_store_stock, kart_users cascade`;
        await seed(tx);
      });
    }),
};
