// Who is making the current request (admin, owner or packer), so that shared code such as the
// change log can say who did it without every function passing the login along.
import { AsyncLocalStorage } from "node:async_hooks";
import type { ChangeBy } from "./store/ops-types";

const g = globalThis as unknown as { __kartActor?: AsyncLocalStorage<{ by?: ChangeBy }> };
const scope = (g.__kartActor ??= new AsyncLocalStorage());

/** Runs one API request with its own place to note who is signed in (route() in http.ts). */
export const withActor = <T>(fn: () => T): T => scope.run({}, fn);

/** Called by the login checks once they know who it is. */
export function setActor(by: ChangeBy) {
  const s = scope.getStore();
  if (s) s.by = by;
}

export const currentActor = (): ChangeBy => scope.getStore()?.by ?? { role: "system", id: "", name: "System" };
