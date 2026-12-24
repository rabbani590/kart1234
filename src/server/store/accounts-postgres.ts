// Family and regular lists in Postgres.
// Lock order everywhere: order row, then stock, then user rows (smallest id first).
import type postgres from "postgres";
import type { Relation } from "@/lib/family";
import { AlreadyInFamily, type AccountsStore, type FamilyRecord, type MemberRecord, type OrderCharge } from "./accounts-types";
import { newId, type OrderRecord } from "./types";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;
type Row = Record<string, unknown>;

export const toOrder = (r: Row): OrderRecord => ({ ...(r.data as OrderRecord), userId: String(r.user_id) });

async function spentBy(db: Sql | Tx, ids: string[], since: number): Promise<Record<string, number>> {
  const out: Record<string, number> = Object.fromEntries(ids.map((id) => [id, 0]));
  if (!ids.length) return out;
  const rows = await db`select data->'orderedBy'->>'id' as member, sum(total)::int as spent from kart_orders
    where data->'orderedBy'->>'id' = any(${ids}) and placed_at >= ${since} and cancelled_at is null group by 1`;
  for (const r of rows) out[String(r.member)] = Number(r.spent);
  return out;
}

async function lockUsers(tx: Tx, ids: string[]) {
  const rows = await tx`select id, wallet from kart_users where id = any(${[...new Set(ids)]}) order by id for update`;
  return new Map(rows.map((r) => [String(r.id), Number(r.wallet)]));
}

export async function moveWallet(tx: Tx, userId: string, amount: number, note: string, id = newId("wt")) {
  await tx`update kart_users set wallet = wallet + ${amount} where id = ${userId}`;
  await tx`insert into kart_wallet_txns (id, user_id, at, amount, note) values (${id}, ${userId}, ${Date.now()}, ${amount}, ${note})`;
}

/** Runs the checks for createOrder and keeps the accounts locked until it commits. */
export async function checkCharge(tx: Tx, c: OrderCharge) {
  const wallets = await lockUsers(tx, [c.userId, c.walletUserId]);
  c.check({
    balance: wallets.get(c.walletUserId) ?? 0,
    memberSpent: c.member ? (await spentBy(tx, [c.member.id], c.member.since))[c.member.id] : undefined,
    couponUsed: c.coupon
      ? !!(await tx`select 1 from kart_orders where user_id = ${c.userId} and data->>'coupon' = ${c.coupon} and cancelled_at is null limit 1`).length
      : false,
  });
}

export async function takeCharge(tx: Tx, c: OrderCharge, orderId: string) {
  if (c.walletAmount > 0) await moveWallet(tx, c.walletUserId, -c.walletAmount, `Paid for order #${orderId}`);
}

/** Account deletion: old khata records, regular list and family go. A family without its owner is deleted. */
export async function deleteAccounts(tx: Tx, userId: string) {
  await tx`delete from kart_khata where user_id = ${userId}`;
  await tx`delete from kart_khata_payments where user_id = ${userId}`;
  await tx`delete from kart_regular_lists where user_id = ${userId}`;
  await tx`delete from kart_families where owner_id = ${userId}`;
  await tx`delete from kart_family_members where user_id = ${userId}`;
}

async function familyWhere(db: Sql | Tx, id: string, lock = false): Promise<FamilyRecord | null> {
  const [f] = lock ? await db`select * from kart_families where id = ${id} for update` : await db`select * from kart_families where id = ${id}`;
  if (!f) return null;
  const members = await db`select * from kart_family_members where family_id = ${id} order by position`;
  return {
    id: f.id,
    name: f.name,
    code: f.code,
    ownerId: f.owner_id,
    ...(f.home_address ? { homeAddress: f.home_address } : {}),
    createdAt: Number(f.created_at),
    members: members.map((m): MemberRecord => ({
      id: m.id,
      ...(m.user_id ? { userId: m.user_id } : {}),
      name: m.name,
      phone: m.phone,
      relation: m.relation as Relation,
      ...(m.is_owner ? { owner: true } : {}),
      ...(m.limit_rs ? { limit: Number(m.limit_rs) } : {}),
    })),
  };
}

async function saveMembers(tx: Tx, f: FamilyRecord) {
  await tx`delete from kart_family_members where family_id = ${f.id}`;
  const rows = f.members.map((m, i) => ({
    id: m.id,
    family_id: f.id,
    user_id: m.userId ?? null,
    position: i,
    name: m.name,
    phone: m.phone,
    relation: m.relation,
    is_owner: !!m.owner,
    limit_rs: m.limit ?? null,
  }));
  await tx`insert into kart_family_members ${tx(rows)}`;
}

/** The unique index on user_id is what keeps a person in one family only. */
function familyError(e: unknown): never {
  if ((e as { constraint_name?: string }).constraint_name === "kart_family_members_user_id_key") throw new AlreadyInFamily();
  throw e;
}

export function accountsPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): AccountsStore {
  const inTx = <T>(fn: (tx: Tx) => Promise<T>) => run((db) => db.begin(fn) as Promise<T>);
  return {
    creditWallet: (userId, amount, note, check, id) =>
      inTx(async (tx) => {
        const balance = (await lockUsers(tx, [userId])).get(userId);
        if (id && (await tx`select 1 from kart_wallet_txns where id = ${id}`).length) return;
        if (id && balance === undefined) throw new Error("user not found");
        check?.(balance ?? 0);
        await moveWallet(tx, userId, amount, note, id);
      }),
    familyOf: (userId) =>
      run(async (db) => {
        const [m] = await db`select family_id from kart_family_members where user_id = ${userId}`;
        return m ? familyWhere(db, m.family_id) : null;
      }),
    familyByCode: (code) =>
      run(async (db) => {
        const [f] = await db`select id from kart_families where code = ${code}`;
        return f ? familyWhere(db, f.id) : null;
      }),
    createFamily: (f) =>
      inTx(async (tx) => {
        await tx`insert into kart_families (id, name, code, owner_id, home_address, created_at)
          values (${f.id}, ${f.name}, ${f.code}, ${f.ownerId}, ${f.homeAddress ? tx.json(f.homeAddress as never) : null}, ${f.createdAt})`;
        await saveMembers(tx, f);
      }).catch(familyError),
    changeFamily: (id, fn) =>
      inTx(async (tx) => {
        const f = await familyWhere(tx, id, true);
        if (!f) return null;
        const next = fn(f);
        if (!next) {
          await tx`delete from kart_families where id = ${id}`;
          return null;
        }
        await tx`update kart_families set name = ${next.name}, code = ${next.code}, home_address = ${next.homeAddress ? tx.json(next.homeAddress as never) : null} where id = ${id}`;
        await saveMembers(tx, next);
        return next;
      }).catch(familyError),
    memberSpend: (ids, since) => run((db) => spentBy(db, ids, since)),
    memberOrders: (ids, limit) =>
      run(async (db) =>
        (await db`select * from kart_orders where data->'orderedBy'->>'id' = any(${ids}) order by placed_at desc limit ${limit}`).map(toOrder),
      ),
    regularList: (userId) =>
      run(async (db) => {
        const [r] = await db`select * from kart_regular_lists where user_id = ${userId}`;
        return { items: r?.items ?? {}, updatedAt: Number(r?.updated_at ?? 0), lastAddedAt: Number(r?.last_added_at ?? 0) };
      }),
    saveRegularList: (userId, l) =>
      run(async (db) => {
        await db`insert into kart_regular_lists (user_id, items, updated_at, last_added_at)
          values (${userId}, ${db.json(l.items as never)}, ${l.updatedAt}, ${l.lastAddedAt})
          on conflict (user_id) do update set items = excluded.items, updated_at = excluded.updated_at, last_added_at = excluded.last_added_at`;
      }),
  };
}
