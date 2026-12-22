/**
 * The script the shop owner pastes into Google Apps Script (script.google.com). Every night it
 * saves a backup in their own Google Drive, reads the saved file again and has the site check it.
 * The server side is src/server/backup.ts. Every 10 minutes it also looks at the site and emails
 * the owner when something is wrong: GitHub starts scripts/site-watch.mjs only when it has time.
 */
export const driveBackupScript = (site: string, key: string) => `// Pakkinti Basket: a safety copy of the shop in your Google Drive every night,
// and an email to you when the website has a problem.
// This script holds a secret key. Do not share it with anyone.
const SITE = ${JSON.stringify(site)};
const KEY = ${JSON.stringify(key)};
const KEEP_DAYS = 30;

// Run this one once. It makes the first backup now and sets the times for the rest.
function start() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("backup").timeBased().everyDays(1).atHour(3).inTimezone("Asia/Kolkata").create();
  ScriptApp.newTrigger("watch").timeBased().everyMinutes(10).create();
  backup();
  watch();
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "Pakkinti Basket: backups and alerts are on", "This is a test. You get an email like this when the website or its database stops working, when the server has a problem, or when a nightly backup is missing.");
  console.log("Done. Look for the folder 'Pakkinti Basket backups' in your Google Drive.");
}

// Looks at the site and sends one email when a problem starts and one when it is over.
function watch() {
  let now = findProblems();
  if (now.length) {
    Utilities.sleep(30000); // one slow moment is not a problem
    now = findProblems();
  }
  const p = PropertiesService.getScriptProperties();
  const before = JSON.parse(p.getProperty("problems") || "[]");
  const started = now.filter((x) => before.indexOf(x) < 0);
  const me = Session.getEffectiveUser().getEmail();
  if (started.length) MailApp.sendEmail(me, "Pakkinti Basket: " + started[0], started.join("\\n") + "\\n\\nMore about it: " + SITE + "/admin/health\\nIf the site doesn't open, look at https://vercel.com/dashboard and https://supabase.com/dashboard");
  else if (before.length && !now.length) MailApp.sendEmail(me, "Pakkinti Basket: all is well again", "This is over:\\n" + before.join("\\n"));
  p.setProperty("problems", JSON.stringify(now));
}

function findProblems() {
  const get = (path) => {
    try {
      return UrlFetchApp.fetch(SITE + path, { headers: {}, muteHttpExceptions: true });
    } catch (e) {
      return null;
    }
  };
  const ok = (r) => r && r.getResponseCode() === 200;
  if (!ok(get("/"))) return ["The website is not working"];
  const health = get("/api/health");
  if (health && health.getResponseCode() === 503) return ["The database is not answering"];
  if (!ok(health)) return ["The website is not working"];
  const h = JSON.parse(health.getContentText());
  const list = [];
  if (h.problems) list.push("Something went wrong on the website");
  if (h.backup === "late") list.push("The nightly backup did not arrive");
  return list;
}

function backup() {
  const began = Date.now();
  const top = folder("folder", "Pakkinti Basket backups", DriveApp);
  save(top, "/api/backup");
  // Old copies go only after a new one is safe.
  const files = top.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    if (f.getName().indexOf("pakkinti-basket-") === 0 && began - f.getDateCreated().getTime() > KEEP_DAYS * 86400000) f.setTrashed(true);
  }
  photos(top, began);
}

// Photos: only the new ones each night, and a fresh full set once a month.
function photos(top, began) {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty("photosSince") || began - Number(p.getProperty("photosSince")) > KEEP_DAYS * 86400000) {
    p.deleteProperty("photosFolder");
    p.setProperty("photosSince", String(began));
    p.setProperty("photosAfter", "");
  }
  const set = folder("photosFolder", "Photos " + new Date(Number(p.getProperty("photosSince"))).toISOString().slice(0, 10), top);
  while (Date.now() - began < 3 * 60000) {
    const r = save(set, "/api/backup?photosAfter=" + encodeURIComponent(p.getProperty("photosAfter") || ""));
    p.setProperty("photosAfter", r.next);
    if (!r.more) {
      // This set is complete, so the older ones can go.
      const sets = top.getFolders();
      while (sets.hasNext()) {
        const s = sets.next();
        if (s.getName().indexOf("Photos ") === 0 && s.getId() !== set.getId()) s.setTrashed(true);
      }
      return;
    }
  }
}

function save(where, path) {
  const res = UrlFetchApp.fetch(SITE + path, { headers: { Authorization: "Bearer " + KEY }, muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error("The site did not give a backup: " + res.getResponseCode() + " " + res.getContentText().slice(0, 300));
  const name = /filename="([^"]+)"/.exec(res.getHeaders()["Content-Disposition"] || res.getHeaders()["content-disposition"] || "");
  const file = where.createFile(res.getBlob().setName(name ? name[1] : "backup.gz"));
  // Read it back from Drive, to be sure that what was saved is what was sent.
  const bytes = DriveApp.getFileById(file.getId()).getBlob().getBytes();
  const sha256 = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes).map((b) => ("0" + (b & 255).toString(16)).slice(-2)).join("");
  const check = UrlFetchApp.fetch(SITE + "/api/backup/confirm", {
    method: "post", contentType: "application/json", payload: JSON.stringify({ sha256: sha256 }),
    headers: { Authorization: "Bearer " + KEY }, muteHttpExceptions: true,
  });
  if (check.getResponseCode() !== 200) {
    file.setTrashed(true);
    throw new Error("The saved backup was not complete: " + check.getContentText().slice(0, 300));
  }
  const r = JSON.parse(check.getContentText());
  if (!r.rows) file.setTrashed(true); // no new photos
  return r;
}

function folder(key, name, parent) {
  const p = PropertiesService.getScriptProperties();
  try {
    const f = DriveApp.getFolderById(p.getProperty(key));
    if (!f.isTrashed()) return f;
  } catch (e) {
    // First time, or the folder was deleted.
  }
  const f = parent.createFolder(name);
  p.setProperty(key, f.getId());
  return f;
}
`;
