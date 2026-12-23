// Checks how faults are noted, and the site watch that emails about them (with a pretend GitHub).
//   node scripts/problems-test.mjs [http://localhost:3000]
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";

const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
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
  const res = await fetch(BASE + p, { method, headers: { "content-type": "application/json", "x-forwarded-for": `10.0.${process.pid % 250}.1`, ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => null) };
}
const token = (await call("POST", "/api/admin/login", { body: { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" } })).data.token;

let r = await call("GET", "/api/admin/problems");
check("only the admin sees the list", r.status === 401, r);
const tag = `Test${Math.random().toString(36).slice(2, 8).replace(/\d/g, "x")}`;
r = await call("POST", "/api/problems", { body: { place: "/cart?phone=9876543210", message: `TypeError: ${tag} for ravi@example.com on 98765 43210` } });
check("a broken page is reported", r.status === 200, r);
r = await call("GET", "/api/admin/problems", { token });
const p = r.data.problems.find((x) => x.message.includes(tag));
check("the admin sees it, without phone or email", p?.source === "browser" && p.place === "/cart" && p.message === `TypeError: ${tag} for <email> on #`, p ?? r);
r = await call("GET", "/api/health");
check("reports from browsers send no alert", r.data.ok && Number.isInteger(r.data.problems) && ["on", "off", "late"].includes(r.data.backup), r);
r = await call("POST", "/api/admin/problems", { token, body: { id: p.id } });
check("marked as solved", r.data.problems.find((x) => x.id === p.id).solvedAt > 0, r);
let last;
for (let i = 0; i < 12; i++) last = await call("POST", "/api/problems", { body: { place: "/", message: `${tag} again` } });
check("one visitor can't flood the list", last.status === 429, last);

// ---------- What bots send is not a problem of the site ----------

const openNow = async () => (await call("GET", "/api/admin/problems", { token })).data.problems.filter((x) => x.source === "server" && !x.solvedAt).map((x) => `${x.place}: ${x.message}`);
const openBefore = await openNow();
const form = { "content-type": "multipart/form-data; boundary=x" };
for (const body of ["junk", '--x\r\nContent-Disposition: form-data; name="0"\r\n\r\n{"then":"$1:x"}\r\n--x--', '--x\r\nContent-Disposition: form-data; name="0"']) {
  for (const headers of [form, { ...form, "next-action": "x" }, { ...form, "next-action": "a".repeat(42) }]) await fetch(BASE, { method: "POST", headers, body });
}
r = await call("GET", "/api/admin/orders/%00", { token });
check("an address with a zero character is refused", r.status === 400 || r.status === 404, r);
r = await call("PATCH", "/api/admin/settings", { token, body: { surgeReason: "\ud83d" } });
check("half an emoji gives no server error", r.status < 500, r);
const catalogBefore = (await call("GET", "/api/admin/catalog", { token })).data.catalog;
r = await call("PUT", "/api/admin/catalog", { token, body: { ...catalogBefore, extraCategories: [null] } });
check("a broken catalogue is refused", r.status === 400, r);
r = await call("PUT", "/api/admin/catalog", { token, body: { ...catalogBefore, extraSubcategories: { x: 1 } } });
check("also with broken sub-categories", r.status === 400, r);
await new Promise((ok) => setTimeout(ok, 1000));
check("and none of it is listed as a problem", (await openNow()).join() === openBefore.join(), await openNow());

// ---------- The site watch ----------

let site = { home: 200, health: 200, body: { ok: true, problems: 0, backup: "off" } };
const issues = [];
const server = http.createServer(async (req, res) => {
  let text = "";
  for await (const c of req) text += c;
  const body = text ? JSON.parse(text) : null;
  const send = (status, data) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(data));
  if (req.url === "/") return send(site.home, {});
  if (req.url === "/api/health") return send(site.health, site.body);
  const m = /^\/gh\/repos\/me\/shop\/issues(?:\/(\d+))?/.exec(req.url);
  if (req.method === "GET") return send(200, [...issues].reverse());
  if (req.method === "PATCH") return send(200, Object.assign(issues[m[1] - 1], body));
  if (req.url.endsWith("/comments")) return send(201, {});
  issues.push({ number: issues.length + 1, state: "open", ...body });
  send(201, issues.at(-1));
});
await new Promise((ok) => server.listen(0, ok));
const at = `http://localhost:${server.address().port}`;
const watch = () =>
  new Promise((ok) => {
    const env = { ...process.env, SITE: at, GITHUB_REPOSITORY: "me/shop", GITHUB_API_URL: `${at}/gh`, GITHUB_TOKEN: "x", WAIT_MS: "10" };
    const c = spawn(process.execPath, [path.join(import.meta.dirname, "site-watch.mjs")], { env, stdio: ["ignore", "ignore", "inherit"] });
    c.on("exit", (code) => (check("site watch ran", code === 0), ok(issues.filter((i) => i.state === "open").map((i) => i.title).join())));
  });
let open = await watch();
check("the first time it sends one test alert", open === "" && issues.length === 1 && /test/.test(issues[0].title) && issues[0].assignees[0] === "me", issues);
site = { ...site, body: { ok: true, problems: 2, backup: "late" } };
open = await watch();
check("alerts for problems and a late backup", open === "Something went wrong on the website,The nightly backup did not arrive", open);
await watch();
check("no second email for the same thing", issues.length === 3, issues);
site = { home: 500, health: 500, body: {} };
open = await watch();
check("alert when the site is down; the others stay open", open.includes("The website is not working") && issues.filter((i) => i.state === "open").length === 3, open);
site = { home: 200, health: 503, body: {} };
open = await watch();
check("database down is its own alert", open.includes("The database is not answering") && !open.includes("not working"), open);
site = { home: 200, health: 200, body: { ok: true, problems: 0, backup: "on" } };
open = await watch();
check("all alerts close when all is well", open === "", open);
server.close();
console.log(`\nAll ${passed} checks passed against ${BASE}`);
