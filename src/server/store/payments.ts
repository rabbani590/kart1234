// Online payments and shared rate limits, for both data stores.
import type postgres from "postgres";
import type { OrderRecord, WalletTxn } from "./types";

type Sql = postgres.Sql;

/**
 * pending: waiting for the customer to pay. paid: the money came in, what it was for still has
 * to be done. done: it is done. failed: not paid in time.
 */
export type PaymentRecord = {
  id: string; // also the order number at Cashfree
  userId: string;
  purpose: "order" | "wallet" | "khata";
  amount: number; // rupees
  status: "pending" | "paid" | "done" | "failed";
  createdAt: number;
  expiresAt: number;
  sessionId: string; // opens Cashfree's payment page
  test: boolean; // Cashfree's test keys: pretend money
  order?: unknown; // what to order once paid (PendingOrder in ../payments.ts); removed when settled
  orderId?: string;
  toWallet?: string; // why the money went to the Pakkinti wallet instead
};

export type Hit = { ok: boolean; n: number; resetIn: number };

export interface PaymentsStore {
  addPayment(p: PaymentRecord): Promise<void>;
  payment(id: string): Promise<PaymentRecord | null>;
  /** The customer's payments that aren't settled yet, newest first. */
  openPayments(userId: string, since: number): Promise<PaymentRecord[]>;
  /** Takes a payment for one server copy until `until`, so it is settled once. "busy" while another copy has it. */
  claimPayment(id: string, until: number): Promise<PaymentRecord | null | "busy">;
  /** Saves it if this claim still holds it; `release` lets go of it. */
  savePayment(p: PaymentRecord, until: number, release: boolean): Promise<void>;
  /** Every wallet movement, oldest first. */
  walletHistory(userId: string): Promise<WalletTxn[]>;
  /** Orders with a bank refund to send or ask about, longest waiting first. */
  refundsDue(now: number, limit: number): Promise<string[]>;
  /** Counts one more use of `key`; not ok after `max` uses within `ms`. */
  hit(key: string, ms: number, max: number): Promise<Hit>;
}

export const PAYMENTS_SQL = `
create table if not exists kart_payments (
  id         text primary key,
  user_id    text not null,
  created_at bigint not null,
  busy_until bigint not null default 0,
  data       jsonb not null
);
create index if not exists kart_payments_user on kart_payments (user_id, created_at desc);

create table if not exists kart_limits (
  key      text primary key,
  n        integer not null,
  reset_at bigint not null
);

-- One online payment can never become two orders.
create unique index if not exists kart_orders_payment on kart_orders ((data->>'paymentId')) where data->>'paymentId' is not null;
create index if not exists kart_orders_refund_due on kart_orders (((data->>'refundDue')::bigint)) where data->>'refundDue' is not null;

alter table kart_payments enable row level security;
alter table kart_limits   enable row level security;
`;

const toPayment = (r: Record<string, unknown>) => ({ ...(r.data as PaymentRecord), id: String(r.id), userId: String(r.user_id) });

export function paymentsPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>): PaymentsStore {
  return {
    addPayment: (p) =>
      run(async (db) => {
        await db`insert into kart_payments (id, user_id, created_at, data) values (${p.id}, ${p.userId}, ${p.createdAt}, ${db.json(p as never)})`;
      }),
    payment: (id) =>
      run(async (db) => {
        const [r] = await db`select * from kart_payments where id = ${id}`;
        return r ? toPayment(r) : null;
      }),
    openPayments: (userId, since) =>
      run(async (db) =>
        (await db`select * from kart_payments where user_id = ${userId} and created_at >= ${since} and data->>'status' in ('pending', 'paid') order by created_at desc`).map(toPayment),
      ),
    claimPayment: (id, until) =>
      run(async (db) => {
        const [r] = await db`update kart_payments set busy_until = ${until} where id = ${id} and busy_until < ${Date.now()} returning *`;
        if (r) return toPayment(r);
        return (await db`select 1 from kart_payments where id = ${id}`).length ? "busy" : null;
      }),
    savePayment: (p, until, release) =>
      run(async (db) => {
        await db`update kart_payments set data = ${db.json(p as never)}, busy_until = ${release ? 0 : until} where id = ${p.id} and busy_until = ${until}`;
      }),
    walletHistory: (userId) =>
      run(async (db) =>
        (await db`select id, at, amount, note from kart_wallet_txns where user_id = ${userId} order by at`).map((t): WalletTxn => ({ id: t.id, at: Number(t.at), amount: Number(t.amount), note: t.note })),
      ),
    refundsDue: (now, limit) =>
      run(async (db) =>
        (await db`select id from kart_orders where data->>'refundDue' is not null and (data->>'refundDue')::bigint <= ${now} order by (data->>'refundDue')::bigint limit ${limit}`).map((r) => String(r.id)),
      ),
    hit: (key, ms, max) =>
      run(async (db) => {
        const now = Date.now();
        const [r] = await db`insert into kart_limits (key, n, reset_at) values (${key}, 1, ${now + ms})
          on conflict (key) do update set
            n = case when kart_limits.reset_at <= ${now} then 1 else kart_limits.n + 1 end,
            reset_at = case when kart_limits.reset_at <= ${now} then excluded.reset_at else kart_limits.reset_at end
          returning n, reset_at`;
        if (Math.random() < 0.02) await db`delete from kart_limits where reset_at <= ${now}`;
        return { ok: r.n <= max, n: Number(r.n), resetIn: Number(r.reset_at) - now };
      }),
  };
}

export type PaymentsData = { payments?: Record<string, { p: PaymentRecord; busyUntil: number }>; limits?: Record<string, { n: number; resetAt: number }> };
type Data = PaymentsData & { orders: OrderRecord[]; txns: (WalletTxn & { userId: string })[] };

export function paymentsJson(load: () => Data, write: <T>(fn: (d: Data) => T) => T): PaymentsStore {
  return {
    async addPayment(p) {
      write((d) => {
        (d.payments ??= {})[p.id] = { p: structuredClone(p), busyUntil: 0 };
      });
    },
    async payment(id) {
      return structuredClone(load().payments?.[id]?.p ?? null);
    },
    async openPayments(userId, since) {
      return Object.values(load().payments ?? {})
        .map((x) => structuredClone(x.p))
        .filter((p) => p.userId === userId && p.createdAt >= since && (p.status === "pending" || p.status === "paid"))
        .sort((a, b) => b.createdAt - a.createdAt);
    },
    async claimPayment(id, until) {
      return write((d) => {
        const x = d.payments?.[id];
        if (!x) return null;
        if (x.busyUntil >= Date.now()) return "busy" as const;
        x.busyUntil = until;
        return structuredClone(x.p);
      });
    },
    async savePayment(p, until, release) {
      write((d) => {
        const x = d.payments?.[p.id];
        if (x?.busyUntil === until) d.payments![p.id] = { p: structuredClone(p), busyUntil: release ? 0 : until };
      });
    },
    async walletHistory(userId) {
      return load()
        .txns.filter((t) => t.userId === userId)
        .map(({ id, at, amount, note }) => ({ id, at, amount, note }))
        .sort((a, b) => a.at - b.at);
    },
    async refundsDue(now, limit) {
      return load()
        .orders.filter((o) => o.refundDue !== undefined && o.refundDue <= now)
        .sort((a, b) => a.refundDue! - b.refundDue!)
        .slice(0, limit)
        .map((o) => o.id);
    },
    async hit(key, ms, max) {
      return write((d) => {
        const now = Date.now();
        const all = (d.limits ??= {});
        for (const [k, l] of Object.entries(all)) if (l.resetAt <= now) delete all[k];
        const l = (all[key] ??= { n: 0, resetAt: now + ms });
        l.n++;
        return { ok: l.n <= max, n: l.n, resetIn: l.resetAt - now };
      });
    },
  };
}
