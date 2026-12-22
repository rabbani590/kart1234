import { KNOWN_MS, type LoginTry, type TriesStore } from "./tries-types";

// The file store runs as one server only, so memory is enough here. A restart clears it.
const g = globalThis as unknown as { __kartTries?: (LoginTry & { ok?: boolean })[] };

export function triesJson(): TriesStore {
  const all = () => (g.__kartTries ??= []);
  return {
    async startTry(t, since, decide) {
      const rows = all().filter((r) => r.kind === t.kind && (r.login === t.login || r.ip === t.ip) && (r.at >= since || r.ok));
      const blocked = decide(rows.filter((r) => !r.ok), rows.some((r) => r.ok && r.login === t.login && r.ip === t.ip));
      if (blocked === null) all().push({ ...t });
      return blocked;
    },
    async endTry(t, how) {
      if (how === "undo") g.__kartTries = all().filter((r) => r.id !== t.id);
      else g.__kartTries = [...all().filter((r) => t.at - r.at < KNOWN_MS && !(r.kind === t.kind && r.login === t.login && r.ip === t.ip)), { ...t, ok: true }];
    },
  };
}
