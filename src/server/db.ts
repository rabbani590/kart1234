// Picks where the backend keeps its data:
//   - Supabase / Postgres when DATABASE_URL (or POSTGRES_URL) is set
//   - otherwise a JSON file (fine for trying things out; resets on Vercel)
// Everything else calls getStore() and never cares which one it is.
import { jsonStore } from "./store/json";
import { databaseUrl, postgresStore } from "./store/postgres";
import type { Store } from "./store/types";

export type { OrderRecord, UserRecord, WaChat, WalletTxn } from "./store/types";
export { newId, OutOfStock } from "./store/types";
export { AlreadyInFamily } from "./store/accounts-types";

export function getStore(): Store {
  return databaseUrl() ? postgresStore : jsonStore;
}
