// The towns the admin added (/admin/towns), kept in the "areas" document. route() in http.ts
// calls freshAreas() before every request, so serviceAreas holds them wherever it is read.
import { addedNames, setAddedAreas, type AddedArea } from "@/lib/data/serviceability";
import { te } from "@/lib/i18n/te";
import { getStore } from "./db";

export const AREAS_DOC = "areas";
const CACHE_MS = 5000; // other server copies pick up a new town within 5 s

type Cache = { at: number; list: AddedArea[]; loading?: Promise<void> };
const g = globalThis as unknown as { __kartAreas?: Cache };
const cache = (g.__kartAreas ??= { at: 0, list: [] });

export function keepAreas(list: AddedArea[]) {
  cache.list = list;
  cache.at = Date.now();
  setAddedAreas(list);
  for (const [en, telugu] of Object.entries(addedNames(list))) te[en] ??= telugu;
}

async function load() {
  try {
    keepAreas((await getStore().getDoc<AddedArea[]>(AREAS_DOC)) ?? []);
  } catch (e) {
    // The request itself reports a database problem; until then the towns known before still count.
    console.error("[areas] could not load the added towns", (e as Error).message);
    cache.at = Date.now();
  }
}

export async function freshAreas() {
  if (Date.now() - cache.at < CACHE_MS) return;
  await (cache.loading ??= load().finally(() => (cache.loading = undefined)));
}

export async function addedAreas(): Promise<AddedArea[]> {
  await freshAreas();
  return cache.list;
}
