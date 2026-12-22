// Safety copies of the database. A script in the shop's own Google Drive (made on /admin/health)
// fetches one every night, checks the saved file and confirms it here. The file is gzipped text,
// one JSON object per line: a header, every row of every kart_ table, and a last line with the
// counts, so a file that was cut short is noticed. scripts/restore-backup.mjs puts it back.
//
// Photos are big and never change, so they come separately and only the new ones are fetched.
import { createHash, randomBytes } from "node:crypto";
import { createGzip } from "node:zlib";
import { Readable } from "node:stream";
import { getStore } from "./db";
import { sameText, sha256 } from "./crypto";
import { ApiError } from "./http";
import { backupConnection } from "./store/postgres";
import { SITE_URL } from "@/lib/site";

type Sent = { sha: string; at: number; bytes: number; rows: number; photos?: { next: string; more: boolean } };
type Doc = {
  keyHash?: string;
  keyAt?: number;
  sent?: Sent[]; // made but not confirmed yet, newest first
  last?: Omit<Sent, "photos">; // the newest one that arrived safely (tables)
  photosAt?: number;
};

const KEY = "backup";
const HOUR_MS = 3600_000;
const LATE_MS = 48 * HOUR_MS;
const PHOTO_BYTES = 12_000_000; // photos in one file; Google accepts files up to 50 MB

const load = async () => (await getStore().getDoc<Doc>(KEY)) ?? {};
const change = (fn: (d: Doc) => Doc) => getStore().updateDoc<Doc, void>(KEY, (cur) => ({ value: fn(cur ?? {}), result: undefined }));

export async function backupStatus() {
  const d = await load();
  const since = d.last?.at ?? d.keyAt ?? 0;
  return {
    possible: getStore().kind === "postgres",
    on: !!d.keyHash,
    late: !!d.keyHash && Date.now() - since > LATE_MS,
    last: d.last ? { at: d.last.at, bytes: d.last.bytes, rows: d.last.rows } : null,
    photosAt: d.photosAt ?? null,
  };
}

/** A new key for the Drive script; the old one stops working. Only its hash is kept. */
export async function newBackupKey() {
  if (getStore().kind !== "postgres") throw new ApiError(409, "no_database", "Connect the database first. This copy keeps its data in a file.");
  // The demo admin login is public on GitHub. Whoever makes a key can download everything.
  if ((process.env.VERCEL || process.env.RENDER) && !process.env.ADMIN_PASSWORD) throw new ApiError(409, "own_password_first", "Set your own ADMIN_PASSWORD first. Until then anyone could make a backup key.");
  const key = randomBytes(32).toString("base64url");
  await change((d) => ({ ...d, keyHash: sha256(key), keyAt: Date.now(), sent: [] }));
  return { key, site: SITE_URL };
}

export async function stopBackups() {
  await change((d) => ({ last: d.last, photosAt: d.photosAt }));
}

export async function requireBackupKey(req: Request) {
  const key = /^Bearer (.+)$/.exec(req.headers.get("authorization") ?? "")?.[1] ?? "";
  const { keyHash } = await load();
  if (!keyHash || !sameText(sha256(key), keyHash)) throw new ApiError(401, "bad_key", "This backup key doesn't work any more. Make a new script on the admin page.");
}

const quote = (name: string) => `"${name.replace(/"/g, '""')}"`;

async function* rowsOf(at: number): AsyncGenerator<string, number> {
  const { db, tables } = await backupConnection();
  try {
    const conn = await db.reserve();
    try {
      // One moment in time for all tables, so an order and its wallet payment are never split.
      await conn`begin isolation level repeatable read read only`;
      const names = (await conn`select table_name as t from information_schema.tables where table_schema = current_schema() and table_type = 'BASE TABLE' and table_name like 'kart\\_%' order by 1`).map((r) => String(r.t));
      yield JSON.stringify({ kind: "pakkinti-basket-backup", version: 1, at, tables: names, schema: tables });
      const counts: Record<string, number> = {};
      let total = 0;
      for (const t of names) {
        counts[t] = 0;
        // Photos without the picture itself: who owns them and who may see them.
        const row = t === "kart_files" ? "(to_jsonb(x) - 'data')" : "to_jsonb(x)";
        const from = t === "kart_files" ? "(select id, owner, public, type, size, at from kart_files)" : quote(t);
        for await (const batch of conn.unsafe(`select ${row}::text as r from ${from} x`).cursor(500)) {
          for (const { r } of batch) yield `{"t":${JSON.stringify(t)},"r":${r}}`;
          counts[t] += batch.length;
          total += batch.length;
        }
      }
      await conn`commit`;
      yield JSON.stringify({ end: true, counts });
      return total;
    } finally {
      conn.release();
    }
  } finally {
    await db.end({ timeout: 5 }).catch(() => {});
  }
}

async function* photosAfter(at: number, after: { at: number; id: string }, place: NonNullable<Sent["photos"]>): AsyncGenerator<string, number> {
  const { db } = await backupConnection();
  try {
    // Photos of the last minute wait for the next night: one still being saved could carry an earlier time.
    const list = await db`select id, at, size from kart_files where (at, id) > (${after.at}, ${after.id}) and at < ${at - 60_000} order by at, id limit 2000`;
    const ids: string[] = [];
    let bytes = 0;
    for (const f of list) {
      if (ids.length && bytes + f.size > PHOTO_BYTES) break;
      ids.push(f.id);
      bytes += f.size;
    }
    yield JSON.stringify({ kind: "pakkinti-basket-photos", version: 1, at });
    let n = 0;
    for (const id of ids) {
      const [r] = await db`select jsonb_build_object('id', id, 'owner', owner, 'public', public, 'type', type, 'size', size, 'at', at, 'data', encode(data, 'base64'))::text as r from kart_files where id = ${id}`;
      if (!r) continue; // removed just now
      n++;
      yield `{"t":"kart_files","r":${r.r}}`;
    }
    const last = list[ids.length - 1];
    if (last) place.next = `${last.at}~${last.id}`;
    place.more = ids.length < list.length || list.length === 2000;
    yield JSON.stringify({ end: true, counts: { kart_files: n } });
    return n;
  } finally {
    await db.end({ timeout: 5 }).catch(() => {});
  }
}

/** Streams the file and notes its fingerprint, which the Drive script must send back. */
function send(name: string, at: number, lines: AsyncGenerator<string, number>, photos?: Sent["photos"]) {
  const hash = createHash("sha256");
  let bytes = 0;
  let rows = 0;
  async function* text() {
    let block = "";
    for (;;) {
      const l = await lines.next();
      if (l.done) {
        rows = l.value;
        break;
      }
      block += l.value + "\n";
      if (block.length > 64_000) {
        yield block;
        block = "";
      }
    }
    if (block) yield block;
  }
  const zip = Readable.from(text(), { objectMode: false }).on("error", (e) => zip.destroy(e)).pipe(createGzip());
  async function* out() {
    for await (const chunk of zip) {
      hash.update(chunk);
      bytes += chunk.length;
      yield new Uint8Array(chunk);
    }
    const sent: Sent = { sha: hash.digest("hex"), at, bytes, rows, ...(photos ? { photos } : {}) };
    await change((d) => ({ ...d, sent: [sent, ...(d.sent ?? [])].slice(0, 60) }));
  }
  return new Response(Readable.toWeb(Readable.from(out(), { objectMode: false })) as ReadableStream, {
    headers: { "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store, no-transform" },
  });
}

const stamp = (at: number) => new Date(at + 5.5 * HOUR_MS).toISOString().slice(0, 16).replace("T", "-").replace(":", ""); // India time

export function sendBackup(after: string | null) {
  const at = Date.now();
  if (after === null) return send(`pakkinti-basket-${stamp(at)}.gz`, at, rowsOf(at));
  const m = /^(\d{1,15})~([\w-]{0,64})$/.exec(after || "0~");
  if (!m) throw new ApiError(400, "bad_field", "photosAfter must be the next value of the file before.");
  const place = { next: m[0], more: false };
  return send(`photos-${stamp(at)}.gz`, at, photosAfter(at, { at: Number(m[1]), id: m[2] }, place), place);
}

/** The script read the saved file again: if its fingerprint is right, that backup counts. For photos it also tells where to go on. */
export async function confirmBackup(sha: string) {
  let found: Sent | undefined;
  await change((d) => {
    found = d.sent?.find((s) => s.sha === sha);
    if (!found) return d;
    const { photos, ...file } = found;
    const sent = d.sent!.filter((s) => s !== found && Date.now() - s.at < 48 * HOUR_MS);
    if (photos) return { ...d, sent, photosAt: file.at };
    return { ...d, sent, last: !d.last || file.at > d.last.at ? file : d.last };
  });
  if (!found) throw new ApiError(409, "not_the_same", "The saved file is not the same as the one that was sent.");
  return { ok: true, rows: found.rows, ...(found.photos ?? {}) };
}
