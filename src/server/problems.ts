// Notes what goes wrong on the live site, so the admin sees it on /admin/health and the site
// watch on GitHub (scripts/site-watch.mjs) can send an email. Same problems are counted together.
import { getStore } from "./db";
import { sha256 } from "./crypto";
import { ApiError, clientIp } from "./http";

export type Problem = {
  id: string;
  source: "server" | "browser";
  place: string; // the route or page
  message: string;
  firstAt: number;
  lastAt: number;
  count: number;
  solvedAt?: number;
};
type Doc = { list: Problem[] }; // newest first

const KEY = "problems";
const DAY_MS = 86400_000;
const KEEP_MS = 30 * DAY_MS;
const MAX: Record<Problem["source"], number> = { server: 100, browser: 50 }; // anyone can send browser problems, so they never push out the server's
const WRITE_EVERY_MS = 10_000;

/** Error texts can carry a phone number, email or address line: keep only what helps to find the fault. */
export function scrub(s: string, max: number) {
  return s
    .replace(/[^\s@"'(=]+@[^\s@"')]+/g, "<email>")
    .replace(/(=\s*\()[^)]*\)/g, "$1…)") // Postgres: Key (phone)=(98…)
    .replace(/([?&][^=\s&]+=)[^&\s]+/g, "$1…")
    .replace(/\d(?:[\s-]?\d){4,}/g, "#")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

// Repeats are counted here and written now and then, so a fault that hits every request doesn't add load.
const g = globalThis as unknown as { __kartProblems?: Map<string, { at: number; waiting: number }>; __kartReports?: { at: number; ip: string }[] };
const written = (g.__kartProblems ??= new Map());

/** Never throws: noting a problem must not cause another one. */
export async function noteProblem(source: Problem["source"], rawPlace: string, rawMessage: string) {
  const place = scrub(rawPlace, 120);
  const message = scrub(rawMessage, 300) || "Unknown error";
  const id = sha256(`${source}|${place}|${message}`).slice(0, 12);
  const now = Date.now();
  const mem = written.get(id) ?? { at: 0, waiting: 0 };
  mem.waiting++;
  written.set(id, mem);
  if (written.size > 500) written.delete(written.keys().next().value!);
  if (now - mem.at < WRITE_EVERY_MS) return;
  const count = mem.waiting;
  mem.at = now;
  mem.waiting = 0;
  try {
    await getStore().updateDoc<Doc, void>(KEY, (cur) => {
      const all = (cur?.list ?? []).filter((p) => now - p.lastAt < KEEP_MS);
      const old = all.find((p) => p.id === id);
      const p: Problem = old ? { ...old, lastAt: now, count: old.count + count } : { id, source, place, message, firstAt: now, lastAt: now, count };
      delete p.solvedAt; // it came back
      const rest = all.filter((x) => x.id !== id);
      const same = rest.filter((x) => x.source === source).slice(0, MAX[source] - 1);
      return { value: { list: [p, ...rest.filter((x) => x.source !== source || same.includes(x))] }, result: undefined };
    });
  } catch (e) {
    console.error("[problems] could not save a problem", e);
  }
}

export const messageOf = (e: unknown) => {
  if (!(e instanceof Error)) return String(e);
  const code = (e as { code?: unknown }).code;
  return `${typeof code === "string" ? `Error ${code}` : e.name}: ${e.message}`; // names of library errors are shortened in the build
};

/** A problem in a customer's or the admin's browser. */
export async function reportFromBrowser(req: Request, body: Record<string, unknown>) {
  const now = Date.now();
  const ip = clientIp(req);
  const recent = (g.__kartReports ?? []).filter((r) => now - r.at < 10 * 60_000);
  if (recent.length >= 200 || recent.filter((r) => r.ip === ip).length >= 10) throw new ApiError(429, "too_many", "Too many reports.");
  g.__kartReports = [...recent, { at: now, ip }];
  if (typeof body.message !== "string" || !body.message || typeof body.place !== "string") throw new ApiError(400, "missing_field", "place and message are required.");
  await noteProblem("browser", body.place.split(/[?#]/)[0], body.message);
}

export const listProblems = async () => (await getStore().getDoc<Doc>(KEY))?.list ?? [];

/** Unsolved faults of the last day in the server itself; browser reports are left out, as anyone can send those. */
export async function openProblems() {
  const now = Date.now();
  return (await listProblems()).filter((p) => p.source === "server" && !p.solvedAt && now - p.lastAt < DAY_MS).length;
}

export async function solveProblems(id: string | null) {
  const now = Date.now();
  return getStore().updateDoc<Doc, Problem[]>(KEY, (cur) => {
    const list = (cur?.list ?? []).map((p) => (!p.solvedAt && (id === null || p.id === id) ? { ...p, solvedAt: now } : p));
    return { value: { list }, result: list };
  });
}
