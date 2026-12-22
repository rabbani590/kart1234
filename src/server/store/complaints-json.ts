// Complaints in the JSON file store.
import type { ComplaintRecord, ComplaintsStore } from "./complaints-types";

export type ComplaintsData = { complaints?: ComplaintRecord[] };

const copy = <T>(x: T): T => structuredClone(x);

export function complaintsJson(load: () => ComplaintsData, write: <T>(fn: (d: ComplaintsData) => T) => T): ComplaintsStore {
  const all = () => load().complaints ?? [];
  return {
    async addComplaint(c) {
      return write((d) => {
        d.complaints ??= [];
        if (d.complaints.some((x) => x.id === c.id)) return false;
        d.complaints.push(copy(c));
        return true;
      });
    },
    async complaint(id) {
      return copy(all().find((c) => c.id === id) ?? null);
    },
    async complaints({ status, userId, limit }) {
      return copy(
        all()
          .filter((c) => (!status || c.status === status) && (!userId || c.userId === userId))
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, limit),
      );
    },
    async complaintCounts() {
      const n: Record<string, number> = {};
      for (const c of all()) n[c.status] = (n[c.status] ?? 0) + 1;
      return n;
    },
    async changeComplaint(id, fn) {
      return write((d) => {
        const i = d.complaints?.findIndex((c) => c.id === id) ?? -1;
        if (i < 0) return null;
        const next = fn(copy(d.complaints![i]));
        d.complaints![i] = next;
        return copy(next);
      });
    },
  };
}
