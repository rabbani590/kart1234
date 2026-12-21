"use client";

import { useSyncExternalStore } from "react";

type Persisted = { persist: { rehydrate: () => unknown } };

/**
 * Hook that loads a persisted store from localStorage once on the client, keeps it
 * in sync with other tabs, and reports when it is ready. Server and first paint: false.
 */
export function hydrationHook(store: Persisted, key: string) {
  let started = false;
  let done = false;
  const listeners = new Set<() => void>();
  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    if (!started) {
      started = true;
      window.addEventListener("storage", (e) => {
        if (e.key === key) void store.persist.rehydrate();
      });
      Promise.resolve(store.persist.rehydrate())
        .catch(() => {})
        .finally(() => {
          done = true;
          listeners.forEach((l) => l());
        });
    }
    return () => listeners.delete(cb);
  };
  return function useHydrated() {
    return useSyncExternalStore(subscribe, () => done, () => false);
  };
}
