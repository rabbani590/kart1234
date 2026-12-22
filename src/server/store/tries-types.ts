// Tries on the store-side logins, for the limits in ../login-guard.ts. `ip` is a hash, not the address itself.
export type LoginTry = { id: string; kind: string; login: string; ip: string; at: number };

export interface TriesStore {
  /**
   * Notes one try and counts it as wrong until endTry() says otherwise. `decide` first sees the
   * tries for the same login or from the same address since `since`, and whether this login has
   * worked from this address before. If it returns something, that is returned and nothing is noted.
   * Tries at the same moment wait for each other, on all server copies.
   */
  startTry<B>(t: LoginTry, since: number, decide: (tries: LoginTry[], known: boolean) => B | null): Promise<B | null>;
  /** ok: right password, which also clears the wrong tries of this login from this address. undo: the try doesn't count. */
  endTry(t: LoginTry, how: "ok" | "undo"): Promise<void>;
}

export const KNOWN_MS = 30 * 86400_000; // how long an address that logged in is remembered
