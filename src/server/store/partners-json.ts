// Registrations and photos in the JSON file store.
import type { ApplicationRecord, FileMeta, PartnersStore } from "./partners-types";

type SavedFile = FileMeta & { data: string }; // base64
export type PartnersData = { applications?: ApplicationRecord[]; files?: SavedFile[] };

const copy = <T>(x: T): T => structuredClone(x);
const metaOf = ({ id, owner, public: open, type, size, at }: SavedFile): FileMeta => ({ id, owner, public: open, type, size, at });

export function partnersJson(load: () => PartnersData, write: <T>(fn: (d: PartnersData) => T) => T): PartnersStore {
  const apps = () => load().applications ?? [];
  const files = () => load().files ?? [];
  return {
    async addApplication(a) {
      return write((d) => {
        d.applications ??= [];
        if (d.applications.some((x) => x.phone === a.phone || x.id === a.id)) return false;
        d.applications.push(copy(a));
        return true;
      });
    },
    async application(id) {
      return copy(apps().find((a) => a.id === id) ?? null);
    },
    async applicationByPhone(phone) {
      return copy(apps().find((a) => a.phone === phone) ?? null);
    },
    async applications({ status, limit }) {
      return copy(
        apps()
          .filter((a) => !status || a.status === status)
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, limit),
      );
    },
    async applicationCounts() {
      const n: Record<string, number> = {};
      for (const a of apps()) n[a.status] = (n[a.status] ?? 0) + 1;
      return n;
    },
    async changeApplication(id, fn) {
      return write((d) => {
        const i = d.applications?.findIndex((a) => a.id === id) ?? -1;
        if (i < 0) return null;
        const next = fn(copy(d.applications![i]));
        d.applications![i] = next;
        return copy(next);
      });
    },
    async deleteApplications(ids) {
      write((d) => {
        d.applications = (d.applications ?? []).filter((a) => !ids.includes(a.id));
        d.files = (d.files ?? []).filter((f) => !ids.includes(f.owner));
      });
    },
    async staleDrafts(before) {
      return apps().filter((a) => a.status === "draft" && a.updatedAt < before).map((a) => a.id);
    },
    async addFile(f, { maxFiles, maxTotal }) {
      return write((d) => {
        d.files ??= [];
        if (d.files.filter((x) => x.owner === f.owner).length >= maxFiles) return "too_many" as const;
        if (d.files.reduce((n, x) => n + x.size, 0) + f.size > maxTotal) return "full" as const;
        d.files.push({ ...f, data: f.data.toString("base64") });
        return "ok" as const;
      });
    },
    async file(id) {
      const f = files().find((x) => x.id === id);
      return f ? { ...metaOf(f), data: Buffer.from(f.data, "base64") } : null;
    },
    async fileMeta(id) {
      const f = files().find((x) => x.id === id);
      return f ? metaOf(f) : null;
    },
    async filesOf(owner) {
      return files().filter((f) => f.owner === owner).map(metaOf);
    },
    async moveFiles(ids, to) {
      write((d) => {
        for (const f of d.files ?? []) if (ids.includes(f.id)) Object.assign(f, to);
      });
    },
    async deleteFiles(ids) {
      write((d) => {
        d.files = (d.files ?? []).filter((f) => !ids.includes(f.id));
      });
    },
  };
}
