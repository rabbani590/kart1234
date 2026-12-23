// Receipts by email, against a stand-in for Brevo that this script runs on port 4011. Start the app
// like this, then run: npm run test:email
//   SAMPLE_DATA=on BREVO_API_URL=http://localhost:4011 BREVO_API_KEY=k1 npm run dev
import http from "node:http";

const BASE = process.argv[2] ?? "http://localhost:3000";
let passed = 0;
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra).slice(0, 1500));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

const mails = [];
let down = false;
const fake = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (req.headers["api-key"] !== "k1") return send(401, { code: "unauthorized", message: "Key not found" });
  if (down) return send(400, { code: "not_enough_credits", message: "no credits for a@b.in" });
  mails.push(JSON.parse(raw));
  send(201, { messageId: "<1@x>" });
});
await new Promise((r) => fake.listen(4011, r));

const caller = () => {
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(call.token ? { authorization: `Bearer ${call.token}` } : {}) }, body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => null);
    return { status: res.status, data, code: data?.error?.code };
  };
  return call;
};
const until = async (what) => {
  for (let i = 0; i < 100 && !what(); i++) await new Promise((r) => setTimeout(r, 100));
  return what();
};

const admin = caller();
admin.token = (await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token;
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });
await admin("PUT", "/api/admin/products/1/stock", { qty: 200 });
check("health says emails are on", (await admin("GET", "/api/health")).data.email === "on");

async function customer() {
  const s = caller();
  const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const otp = (await s("POST", "/api/auth/send-otp", { phone })).data;
  s.token = (await s("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token;
  return s;
}
const place = async (s) => (await s("POST", "/api/orders", { items: { 1: 3 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod" } })).data.order;
const deliver = async (o) => {
  let r;
  for (const status of ["accepted", "picking", "packed", "out", "delivered"]) r = await admin("POST", `/api/admin/orders/${o.id}/status`, { status });
  return r;
};

const a = await customer();
for (const bad of ["x", "a@b", "a@b.in, c@d.in", "A <a@b.in>"]) check(`profile refuses "${bad}"`, (await a("PATCH", "/api/me", { email: bad })).code === "bad_email");
await a("PATCH", "/api/me", { email: "asha@test.in" });
const o1 = await place(a);
const path = `/api/orders/${o1.id}/receipt/email`;
check("nothing to email before delivery", (await a("POST", path, {})).code === "not_ready" && mails.length === 0);
check("the store delivers", (await deliver(o1)).status === 200);
await until(() => mails.length);
const m = mails[0];
check("one email, to the customer", mails.length === 1 && m?.to.length === 1 && m.to[0].email === "asha@test.in", mails.length);
check("from noreply, answers go to support", m.sender.email === "noreply@pakkintibasket.in" && m.replyTo.email.includes("@"), m.sender);
check("names the order", m.subject.includes(o1.id) && m.htmlContent.includes(o1.id) && m.textContent.includes(o1.id));
check("with the receipt as a PDF", m.attachment.length === 1 && m.attachment[0].name.endsWith(".pdf") && Buffer.from(m.attachment[0].content, "base64").subarray(0, 5).toString() === "%PDF-");

const b = await customer();
const o2 = await place(b);
await deliver(o2);
await new Promise((r) => setTimeout(r, 1500));
check("no address, no email", mails.length === 1);
const path2 = `/api/orders/${o2.id}/receipt/email`;
let r = await b("GET", path2);
check("the page knows there is no address yet", r.data.on === true && r.data.email === null, r);
check("someone else's order is not found", (await a("POST", path2, { email: "asha@test.in" })).code === "not_found" && (await caller()("POST", path2, {})).status === 401);
check("a wrong address is refused", (await b("POST", path2, { email: "nope" })).code === "bad_email" && (await b("POST", path2, {})).code === "bad_email");
r = await b("POST", `${path2}?lang=te`, { email: " ravi@test.in " });
check("sent when asked, and the address is kept", r.data?.sent && mails.length === 2 && mails[1].to[0].email === "ravi@test.in" && (await b("GET", "/api/me")).data.user.email === "ravi@test.in", r);

down = true;
check("a refused email is an error for the one who asked", (await b("POST", path2, {})).code === "email_failed");
const o3 = await place(a);
check("a refused email doesn't stop the delivery", (await deliver(o3)).status === 200 && (await a("GET", `/api/orders/${o3.id}`)).status === 200);
await new Promise((r) => setTimeout(r, 1500));
const problems = JSON.stringify((await admin("GET", "/api/admin/problems")).data);
check("the admin sees why, without the address", problems.includes("not_enough_credits") && !problems.includes("a@b.in"), problems);
down = false;
await b("POST", path2, {});
check("at most 3 times a day for one order", (await b("POST", path2, {})).code === "too_many");

console.log(`\n${passed} checks passed`);
fake.close();
