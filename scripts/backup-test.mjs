// Checks backups from start to end: makes one through the site the way the Google Drive script
// does, puts it back into an empty database and compares every row.
//   Start the app with DATABASE_URL, then:
//   DATABASE_URL=<the same> RESTORE_URL=<an empty database> node scripts/backup-test.mjs [http://localhost:3000]
// Both must be test databases on this computer.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import postgres from "postgres";
import { driveBackupScript } from "../src/lib/drive-backup-script.ts";

const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
const { DATABASE_URL, RESTORE_URL } = process.env;
for (const u of [DATABASE_URL, RESTORE_URL, BASE]) {
  if (!u || !["localhost", "127.0.0.1"].includes(new URL(u).hostname)) {
    console.error("Set DATABASE_URL and RESTORE_URL to test databases on this computer.");
    process.exit(1);
  }
}
let passed = 0;
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}
async function call(method, p, { token, body } = {}) {
  const res = await fetch(BASE + p, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => null) };
}

const db = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kart-backup-"));

// ---------- Google's services, as far as the script uses them ----------

const props = new Map();
let nextId = 1;
let harm = null; // changes a file while it is being saved
const all = new Map();
class File {
  constructor(name, bytes) { Object.assign(this, { id: `f${nextId++}`, name, bytes, trashed: false, made: new Date() }); all.set(this.id, this); }
  getId() { return this.id; }
  getName() { return this.name; }
  getDateCreated() { return this.made; }
  setTrashed(v) { this.trashed = v; }
  isTrashed() { return this.trashed; }
  getBlob() { return { getBytes: () => [...this.bytes].map((b) => (b > 127 ? b - 256 : b)) }; }
}
class Folder extends File {
  constructor(name) { super(name, Buffer.alloc(0)); this.files = []; this.folders = []; }
  createFile(blob) { const f = new File(blob.name, harm ? harm(blob.bytes) : blob.bytes); this.files.push(f); return f; }
  createFolder(name) { const f = new Folder(name); this.folders.push(f); return f; }
  getFiles() { return iterator(this.files); }
  getFolders() { return iterator(this.folders); }
}
const iterator = (list) => { const l = list.filter((x) => !x.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; };
const root = new Folder("My Drive");
const byId = (id) => { if (!all.has(id)) throw new Error("not found"); return all.get(id); };
const triggers = [];
const mails = [];
let site = null; // answers in place of the real site
const google = {
  console: { log: () => {} },
  DriveApp: { createFolder: (n) => root.createFolder(n), getFolderById: byId, getFileById: byId },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v), deleteProperty: (k) => props.delete(k) }) },
  ScriptApp: {
    getProjectTriggers: () => [...triggers],
    deleteTrigger: (t) => triggers.splice(triggers.indexOf(t), 1),
    newTrigger: (fn) => { const t = { fn }; const b = { timeBased: () => b, everyDays: () => b, everyMinutes: (m) => ((t.minutes = m), b), atHour: (h) => ((t.hour = h), b), inTimezone: (z) => ((t.zone = z), b), create: () => triggers.push(t) }; return b; },
  },
  MailApp: { sendEmail: (to, subject, body) => mails.push({ to, subject, body }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => "owner@example.com" }) },
  UrlFetchApp: {
    fetch(url, o) {
      const fake = site && url.startsWith(BASE) ? site(url.slice(BASE.length)) : null;
      if (fake) {
        if (!fake.status) throw new Error("Address unavailable");
        return { getResponseCode: () => fake.status, getContentText: () => JSON.stringify(fake.body ?? {}) };
      }
      const head = path.join(dir, "head"), out = path.join(dir, "out");
      const args = ["-s", "-D", head, "-o", out, ...Object.entries(o.headers).flatMap(([k, v]) => ["-H", `${k}: ${v}`])];
      if (o.method === "post") args.push("-H", `content-type: ${o.contentType}`, "--data-raw", o.payload);
      execFileSync("curl", [...args, url]);
      const lines = fs.readFileSync(head, "utf8").trim().split(/\r?\n/);
      const bytes = fs.readFileSync(out);
      return {
        getResponseCode: () => Number(lines[0].split(" ")[1]),
        getHeaders: () => Object.fromEntries(lines.slice(1).map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()])),
        getContentText: () => bytes.toString(),
        getBlob: () => { const b = { bytes, setName: (n) => ((b.name = n), b) }; return b; },
      };
    },
  },
  Utilities: { sleep: () => {}, DigestAlgorithm: { SHA_256: 1 }, computeDigest: (_, b) => [...createHash("sha256").update(Buffer.from(b.map((x) => x & 255))).digest()].map((x) => (x > 127 ? x - 256 : x)) },
};
const runScript = (key, fn) => vm.runInNewContext(`${driveBackupScript(BASE, key)}\n${fn}();`, { ...google });
const throws = (fn) => { try { fn(); return ""; } catch (e) { return e.message; } };

// ---------- Something worth saving ----------

const token = (await call("POST", "/api/admin/login", { body: { email: "admin@pakkintibasket.in", password: "basket1234" } })).data.token;
const phone = "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const otp = (await call("POST", "/api/auth/send-otp", { body: { phone } })).data;
const me = (await call("POST", "/api/auth/verify-otp", { body: { phone, otp: otp.demoOtp, otpToken: otp.otpToken } })).data.token;
await call("PATCH", "/api/me", { token: me, body: { name: `Lakshmi "లక్ష్మి" O'Neil \\ 🥕` } });
await call("POST", "/api/orders", { token: me, body: { items: { 1: 1 }, address: "1-2, Main Road,\nVuyyuru", pincode: "521165", payment: { kind: "cod" } } });
const long = Date.now() - 3600_000;
const pics = Array.from({ length: 9 }, (_, i) => ({ id: `test${Date.now()}x${i}`, bytes: Buffer.alloc(1_900_000, i + 200) }));
for (const [i, p] of pics.entries()) await db`insert into kart_files (id, owner, public, type, size, at, data) values (${p.id}, 'app_test', false, 'image/jpeg', ${p.bytes.length}, ${long + (i > 5 ? 5 : i)}, ${p.bytes})`;

// ---------- Who may do what ----------

let r = await call("POST", "/api/admin/backup", { token: me });
check("a customer can't make a backup key", r.status === 401, r);
r = await call("GET", "/api/backup");
check("no backup without a key", r.status === 401, r);
r = await call("GET", "/api/backup", { token });
check("the admin login is not a backup key", r.status === 401, r);
const oldKey = (await call("POST", "/api/admin/backup", { token })).data.key;
r = await call("POST", "/api/admin/backup", { token });
const key = r.data.key;
check("the admin makes a key", key?.length > 40, r);
check("a new key stops the old one", (await call("GET", "/api/backup", { token: oldKey })).status === 401);
r = await call("GET", "/api/admin/backup", { token });
check("on, but nothing arrived yet", r.data.on && !r.data.late && (r.data.last === null || r.data.last.at < Date.now() - 1000), r);
check("the key itself is not kept", !JSON.stringify(await db`select value from kart_docs where key = 'backup'`).includes(key));

// ---------- The Drive script ----------

const before = Date.now();
runScript(key, "start");
const top = root.folders[0];
const saved = top.files.filter((f) => !f.trashed);
check("one backup in the Drive folder", saved.length === 1 && /^pakkinti-basket-20\d\d-\d\d-\d\d-\d{4}\.gz$/.test(saved[0].name), saved.map((f) => f.name));
check("it runs every night at 3 in India", triggers.length === 2 && triggers[0].fn === "backup" && triggers[1].fn === "watch" && triggers[1].minutes === 10 && triggers[0].hour === 3 && triggers[0].zone === "Asia/Kolkata", triggers);
r = await call("GET", "/api/admin/backup", { token });
check("the site says it arrived safely", r.data.last?.at >= before && r.data.last.bytes === saved[0].bytes.length && r.data.photosAt >= before, r);
const set = top.folders[0];
check("photos in pieces", set.files.filter((f) => !f.trashed).length >= 2, set.files.map((f) => [f.name, f.trashed]));

harm = (b) => b.subarray(0, b.length - 20);
const sayings = throws(() => runScript(key, "backup"));
harm = null;
check("a damaged copy is noticed and thrown away", /not complete/.test(sayings) && top.files.filter((f) => !f.trashed).length === 1, sayings);
top.files[0].made = new Date(Date.now() - 31 * 86400_000);
const photoCount = set.files.filter((f) => !f.trashed).length;
runScript(key, "backup");
check("the next night: old copies go, no photo is fetched twice", top.files[0].trashed && top.files.filter((f) => !f.trashed).length === 1 && set.files.filter((f) => !f.trashed).length === photoCount, top.files.length);
props.set("photosSince", String(Date.now() - 31 * 86400_000));
runScript(key, "backup");
check("after a month: a fresh set of photos, then the old one goes", set.trashed && top.folders[1].files.filter((f) => !f.trashed).length === photoCount);

// ---------- Emails about problems ----------

check("a test email at the start", mails.some((m) => m.to === "owner@example.com" && /alerts are on/.test(m.subject)), mails);
const watch = (answer) => {
  mails.length = 0;
  site = answer;
  runScript(key, "watch");
  site = null;
  return mails.map((m) => m.subject).join();
};
const fine = (p) => ({ status: 200, body: p === "/" ? {} : { ok: true, problems: 0, backup: "on" } });
watch(fine);
check("no email when all is well", watch(fine) === "", mails);
check("an email when the site can't be reached", watch(() => ({ status: 0 })) === "Pakkinti Basket: The website is not working", mails);
check("only one email for it", watch(() => ({ status: 500 })) === "", mails);
check("an email when the database is down", watch((p) => (p === "/" ? fine(p) : { status: 503 })) === "Pakkinti Basket: The database is not answering", mails);
watch((p) => (p === "/" ? fine(p) : { status: 200, body: { problems: 1, backup: "late" } }));
check("an email for server problems and a late backup", /went wrong/.test(mails[0].subject) && /did not arrive/.test(mails[0].body), mails);
check("an email when it is over", watch(fine) === "Pakkinti Basket: all is well again", mails);

// ---------- Put it back ----------

const files = [top.files.filter((f) => !f.trashed).at(-1), ...top.folders[1].files.filter((f) => !f.trashed)].map((f, i) => {
  const p = path.join(dir, `${i}.gz`);
  fs.writeFileSync(p, f.bytes);
  return p;
});
const restore = (url, ...f) => spawnSync(process.execPath, [path.join(import.meta.dirname, "restore-backup.mjs"), ...f], { env: { ...process.env, DATABASE_URL: url }, encoding: "utf8" });
let x = restore(DATABASE_URL, ...files);
check("it never goes over a database in use", x.status === 1 && /already has customers/.test(x.stderr), x);
fs.writeFileSync(path.join(dir, "cut.gz"), fs.readFileSync(files[0]).subarray(0, -500));
x = restore(RESTORE_URL, path.join(dir, "cut.gz"));
check("a cut-off file is refused", x.status === 1 && /Nothing was restored/.test(x.stderr), x);
const back = postgres(RESTORE_URL, { max: 1, onnotice: () => {} });
check("and leaves the new database empty", (await back`select 1 from information_schema.tables where table_name like 'kart\\_%'`).length === 0);
x = restore(RESTORE_URL, ...files);
check("restored", x.status === 0, x);

const tables = (await db`select table_name as t from information_schema.tables where table_name like 'kart\\_%' order by 1`).map((t) => t.t);
let rows = 0;
for (const t of tables) {
  // The note about the backup itself changed after the copy was made.
  const q = `select count(*)::int as n, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) as sum from ${t} x ${t === "kart_docs" ? "where key <> 'backup'" : ""}`;
  const [[a], [b]] = [await db.unsafe(q), await back.unsafe(q)];
  if (a.n !== b.n || a.sum !== b.sum) check(`${t} is the same`, false, { a, b });
  rows += a.n;
}
check(`all ${tables.length} tables are the same, row by row (${rows} rows, photos too)`, rows > 0 && (await back`select data from kart_files where id = ${pics[8].id}`)[0].data.equals(pics[8].bytes));

r = await call("DELETE", "/api/admin/backup", { token });
check("backups can be stopped", r.data.on === false && (await call("GET", "/api/backup", { token: key })).status === 401, r);
await db`delete from kart_files where owner = 'app_test'`;
fs.rmSync(dir, { recursive: true });
await db.end();
await back.end();
console.log(`\nAll ${passed} checks passed against ${BASE}`);
