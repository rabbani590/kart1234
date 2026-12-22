// Puts a backup from Google Drive back into a database.
//   DATABASE_URL=postgres://... node scripts/restore-backup.mjs <backup.gz> [photos-1.gz photos-2.gz ...]
// The database must be new or empty (a new Supabase project, for example). Files are only read.
// Everything goes in as one step: if anything is wrong with a file, the database stays as it was.
// Backup files hold customers' names, phones and addresses: never put them on GitHub.
import fs from "node:fs";
import readline from "node:readline";
import { createGunzip } from "node:zlib";
import postgres from "postgres";

const [file, ...photoFiles] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!file || !url) {
  console.error("Use: DATABASE_URL=postgres://... node scripts/restore-backup.mjs <backup.gz> [photo files]");
  process.exit(1);
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, { max: 1, prepare: false, ssl: local || /sslmode=disable/.test(url) ? false : "require", onnotice: () => {} });

const quote = (n) => {
  if (!/^kart_[a-z0-9_]+$/.test(n)) throw new Error(`Strange table name in the backup: ${n}`);
  return `"${n}"`;
};

/** Reads one file and checks that it is whole. `onRows(table, rows)` gets them in groups. */
async function read(path, kind, onHead, onRows) {
  const input = fs.createReadStream(path);
  const zip = input.pipe(createGunzip());
  input.on("error", (e) => zip.destroy(e));
  let head, end, table = "", rows = [], bytes = 0;
  const counts = {};
  const flush = async () => {
    if (rows.length) await onRows(table, rows);
    rows = [];
    bytes = 0;
  };
  for await (const line of readline.createInterface({ input: zip, crlfDelay: Infinity })) {
    if (!line) continue;
    const x = JSON.parse(line);
    if (!head) {
      head = x;
      if (x.kind !== kind || x.version !== 1) throw new Error(`${path} is not a ${kind} file.`);
      await onHead(x);
    } else if (x.end) {
      end = x;
    } else {
      if (x.t !== table || rows.length >= 500 || bytes > 4_000_000) await flush();
      table = x.t;
      rows.push(x.r);
      bytes += line.length;
      counts[x.t] = (counts[x.t] ?? 0) + 1;
    }
  }
  await flush();
  if (!end) throw new Error(`${path} is cut off: the last line is missing. Use another backup.`);
  for (const [t, n] of Object.entries(end.counts)) if ((counts[t] ?? 0) !== n) throw new Error(`${path}: ${t} should have ${n} rows but has ${counts[t] ?? 0}.`);
  return { at: head.at, counts };
}

try {
  await sql.begin(async (tx) => {
    const used = await tx`select 1 from information_schema.tables where table_schema = current_schema() and table_name in ('kart_users', 'kart_orders')`;
    if (used.length) {
      const [{ n }] = await tx`select ((select count(*) from kart_users) + (select count(*) from kart_orders))::int as n`;
      if (n) throw new Error("This database already has customers or orders. Restore into a new, empty one, then point DATABASE_URL of the site to it.");
    }
    const photos = []; // who owns which photo, from the main file
    let tables = [];
    let links = [];
    const main = await read(
      file,
      "pakkinti-basket-backup",
      async (head) => {
        for (const s of head.schema) await tx.unsafe(s);
        tables = head.tables;
        // Rows the site makes by itself on a new database (stock, settings) give way to the backup's.
        await tx.unsafe(`truncate ${tables.map(quote).join(", ")} cascade`);
        // Links between tables are taken off while filling them in any order. Putting them back checks every row.
        links = await tx`select conrelid::regclass::text as t, quote_ident(conname) as name, pg_get_constraintdef(oid) as def from pg_constraint
          where contype = 'f' and conrelid::regclass::text = any(${tables})`;
        for (const l of links) await tx.unsafe(`alter table ${quote(l.t)} drop constraint ${l.name}`);
      },
      async (t, rows) => {
        if (t === "kart_files") return void photos.push(...rows);
        await tx.unsafe(`insert into ${quote(t)} select * from jsonb_populate_recordset(null::${quote(t)}, $1::text::jsonb)`, [JSON.stringify(rows)]);
      },
    );
    const want = new Map(photos.map((p) => [p.id, p]));
    let put = 0;
    for (const f of photoFiles) {
      await read(f, "pakkinti-basket-photos", async () => {}, async (_, rows) => {
        for (const r of rows) {
          const p = want.get(r.id); // photos removed later stay away
          if (!p) continue;
          const done = await tx`insert into kart_files (id, owner, public, type, size, at, data)
            values (${p.id}, ${p.owner}, ${p.public}, ${p.type}, ${p.size}, ${p.at}, decode(${r.data}, 'base64')) on conflict do nothing`;
          put += done.count;
        }
      });
    }
    for (const l of links) await tx.unsafe(`alter table ${quote(l.t)} add constraint ${l.name} ${l.def}`);
    for (const t of tables) {
      if (t === "kart_files") continue;
      const [{ n }] = await tx.unsafe(`select count(*)::int as n from ${quote(t)}`);
      if (n !== (main.counts[t] ?? 0)) throw new Error(`${t}: ${n} rows arrived instead of ${main.counts[t] ?? 0}.`);
    }
    console.log(`Backup of ${new Date(main.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} (India time)`);
    for (const [t, n] of Object.entries(main.counts)) if (t !== "kart_files") console.log(`  ${t}: ${n}`);
    console.log(`  photos: ${put} of ${photos.length}${put < photos.length ? " (give all the photo files of the newest set to get the rest)" : ""}`);
  });
  console.log("Restored. Set DATABASE_URL of the site to this database and redeploy.");
} catch (e) {
  console.error(`Nothing was restored. ${e.message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
