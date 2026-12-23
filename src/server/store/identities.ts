// Other ways to log in (a Google account, an email address, a password), kept with a customer's phone account.
import type postgres from "postgres";
import type { UserRecord } from "./types";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export type Provider = "google" | "email";
export type IdentityKey = { provider: Provider; id: string }; // id: Google's own number for the account, or the email address in small letters

export type Password = { hash: string; at: number };

export interface IdentitiesStore {
  /** The customer this login belongs to; stamps the login time. */
  loginIdentity(k: IdentityKey): Promise<UserRecord | null>;
  /**
   * Links it to this customer, in place of an earlier one of the same kind, and takes it from any other
   * customer. With onlyIfFree it does nothing when either of them is linked already.
   */
  linkIdentity(k: IdentityKey, userId: string, onlyIfFree?: boolean): Promise<void>;
  /** The customer with this phone number or linked email address, and their password (null: none made yet). */
  passwordOf(login: { phone: string } | { email: string }): Promise<{ userId: string; phone: string; password: Password | null } | null>;
  userPassword(userId: string): Promise<Password | null>;
  /** Replacing a password also ends every login from before. */
  setPassword(userId: string, p: Password): Promise<void>;
}

export type IdentitiesData = { identities?: (IdentityKey & { userId: string; at: number })[]; passwords?: Record<string, Password> };

export const IDENTITIES_SQL = `
create table if not exists kart_identities (
  provider text not null,
  id       text not null,
  user_id  text not null references kart_users(id) on delete cascade,
  at       bigint not null,
  primary key (provider, id),
  unique (user_id, provider)
);

create table if not exists kart_passwords (
  user_id text primary key references kart_users(id) on delete cascade,
  hash    text not null,
  at      bigint not null
);
alter table kart_users add column if not exists logins_from bigint;

alter table kart_passwords enable row level security;
alter table kart_identities enable row level security;
`;

export function deleteIdentitiesJson(d: IdentitiesData, userId: string) {
  d.identities = (d.identities ?? []).filter((x) => x.userId !== userId);
  delete d.passwords?.[userId];
}
export async function deleteIdentities(tx: Tx, userId: string) {
  await tx`delete from kart_identities where user_id = ${userId}`;
  await tx`delete from kart_passwords where user_id = ${userId}`;
}

export function identitiesJson(write: <T>(fn: (d: IdentitiesData & { users: UserRecord[] }) => T) => T): IdentitiesStore {
  return {
    async loginIdentity(k) {
      return write((d) => {
        const link = d.identities?.find((x) => x.provider === k.provider && x.id === k.id);
        const u = link && d.users.find((x) => x.id === link.userId);
        if (!u) return null;
        u.lastLoginAt = Date.now();
        return structuredClone(u);
      });
    },
    async linkIdentity({ provider, id }, userId, onlyIfFree) {
      write((d) => {
        if (onlyIfFree && d.identities?.some((x) => x.provider === provider && (x.id === id || x.userId === userId))) return;
        d.identities = [...(d.identities ?? []).filter((x) => x.provider !== provider || (x.id !== id && x.userId !== userId)), { provider, id, userId, at: Date.now() }];
      });
    },
    async passwordOf(login) {
      return write((d) => {
        const id = "email" in login ? d.identities?.find((x) => x.provider === "email" && x.id === login.email)?.userId : undefined;
        const u = d.users.find((x) => ("phone" in login ? x.phone === login.phone : x.id === id));
        return u ? { userId: u.id, phone: u.phone, password: d.passwords?.[u.id] ?? null } : null;
      });
    },
    async userPassword(userId) {
      return write((d) => d.passwords?.[userId] ?? null);
    },
    async setPassword(userId, p) {
      write((d) => {
        d.passwords ??= {};
        const u = d.users.find((x) => x.id === userId);
        if (u && d.passwords[userId]) u.loginsFrom = p.at;
        d.passwords[userId] = { ...p };
      });
    },
  };
}

export function identitiesPostgres(run: <T>(fn: (db: Sql) => Promise<T>) => Promise<T>, toUser: (r: postgres.Row) => UserRecord): IdentitiesStore {
  return {
    loginIdentity: (k) =>
      run(async (db) => {
        const [r] = await db`update kart_users u set last_login_at = ${Date.now()} from kart_identities i
          where i.provider = ${k.provider} and i.id = ${k.id} and u.id = i.user_id returning u.*`;
        return r ? toUser(r) : null;
      }),
    linkIdentity: async ({ provider, id }, userId, onlyIfFree) => {
      await run((db) =>
        db.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(735130)`; // two links at once could each hold what the other needs
          if (onlyIfFree && (await tx`select 1 from kart_identities where provider = ${provider} and (id = ${id} or user_id = ${userId})`).length) return;
          await tx`delete from kart_identities where provider = ${provider} and (id = ${id} or user_id = ${userId})`;
          await tx`insert into kart_identities (provider, id, user_id, at) values (${provider}, ${id}, ${userId}, ${Date.now()})`;
        }),
      );
    },
    passwordOf: (login) =>
      run(async (db) => {
        const [r] = await db`select u.id, u.phone, p.hash, p.at from kart_users u left join kart_passwords p on p.user_id = u.id
          where ${"phone" in login ? db`u.phone = ${login.phone}` : db`u.id = (select user_id from kart_identities where provider = 'email' and id = ${login.email})`}`;
        return r ? { userId: String(r.id), phone: String(r.phone), password: r.hash ? { hash: String(r.hash), at: Number(r.at) } : null } : null;
      }),
    userPassword: (userId) =>
      run(async (db) => {
        const [r] = await db`select hash, at from kart_passwords where user_id = ${userId}`;
        return r ? { hash: String(r.hash), at: Number(r.at) } : null;
      }),
    setPassword: async (userId, p) => {
      await run((db) =>
        db.begin(async (tx) => {
          await tx`update kart_users set logins_from = ${p.at} where id = ${userId} and exists (select 1 from kart_passwords where user_id = ${userId})`;
          await tx`insert into kart_passwords (user_id, hash, at) values (${userId}, ${p.hash}, ${p.at}) on conflict (user_id) do update set hash = excluded.hash, at = excluded.at`;
        }),
      );
    },
  };
}
