// Other ways to log in (a Google account, an email address), linked to a customer's phone account.
import type postgres from "postgres";
import type { UserRecord } from "./types";

type Sql = postgres.Sql;
type Tx = postgres.TransactionSql;

export type Provider = "google" | "email";
export type IdentityKey = { provider: Provider; id: string }; // id: Google's own number for the account, or the email address in small letters

export interface IdentitiesStore {
  /** The customer this login belongs to; stamps the login time. */
  loginIdentity(k: IdentityKey): Promise<UserRecord | null>;
  /** Links it to this customer, in place of an earlier one of the same kind, and takes it from any other customer. */
  linkIdentity(k: IdentityKey, userId: string): Promise<void>;
}

export type IdentitiesData = { identities?: (IdentityKey & { userId: string; at: number })[] };

export const IDENTITIES_SQL = `
create table if not exists kart_identities (
  provider text not null,
  id       text not null,
  user_id  text not null references kart_users(id) on delete cascade,
  at       bigint not null,
  primary key (provider, id),
  unique (user_id, provider)
);

alter table kart_identities enable row level security;
`;

export function deleteIdentitiesJson(d: IdentitiesData, userId: string) {
  d.identities = (d.identities ?? []).filter((x) => x.userId !== userId);
}
export async function deleteIdentities(tx: Tx, userId: string) {
  await tx`delete from kart_identities where user_id = ${userId}`;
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
    async linkIdentity({ provider, id }, userId) {
      write((d) => {
        d.identities = [...(d.identities ?? []).filter((x) => x.provider !== provider || (x.id !== id && x.userId !== userId)), { provider, id, userId, at: Date.now() }];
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
    linkIdentity: async ({ provider, id }, userId) => {
      await run((db) =>
        db.begin(async (tx) => {
          await tx`select pg_advisory_xact_lock(735130)`; // two links at once could each hold what the other needs
          await tx`delete from kart_identities where provider = ${provider} and (id = ${id} or user_id = ${userId})`;
          await tx`insert into kart_identities (provider, id, user_id, at) values (${provider}, ${id}, ${userId}, ${Date.now()})`;
        }),
      );
    },
  };
}
