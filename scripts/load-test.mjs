// Many customers at once: each opens the shop, looks around, logs in, orders and watches the order.
// Then a crowd goes for the last few of one product, to see that nothing is sold twice.
//   node scripts/load-test.mjs [http://localhost:3000] [--users 200] [--seconds 40]
// Vercel runs several copies of the server when it is busy. To test that, start copies on more ports
// with the same database and give all addresses with commas between them.
// Only for a private copy with test data: it makes hundreds of orders. It refuses any other address.
const args = process.argv.slice(2);
const opt = (name, or) => (args.includes(`--${name}`) ? Number(args[args.indexOf(`--${name}`) + 1]) : or);
const BASES = (args.find((a) => a.startsWith("http")) ?? "http://localhost:3000").split(",");
let turn = 0;
const USERS = opt("users", 200);
const SECONDS = opt("seconds", 40);
if (BASES.some((b) => !["localhost", "127.0.0.1"].includes(new URL(b).hostname))) {
  console.error("Never run this against the live site: start a copy on this computer with a test database.");
  process.exit(1);
}

const stats = new Map();
const wrong = new Map();
async function call(name, method, path, { token, body, ip, okay = [] } = {}) {
  const t = performance.now();
  let status = 0, data = null;
  try {
    const res = await fetch(BASES[turn++ % BASES.length] + path, {
      method,
      headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...(ip ? { "x-forwarded-for": ip } : {}) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    status = res.status;
    const text = await res.text();
    if (res.headers.get("content-type")?.includes("json")) data = JSON.parse(text);
  } catch (e) {
    data = { error: { code: e.name } };
  }
  const s = stats.get(name) ?? { times: [], bad: 0 };
  stats.set(name, s);
  s.times.push(performance.now() - t);
  if ((status < 200 || status >= 300) && !okay.includes(data?.error?.code)) {
    s.bad++;
    const key = `${name}: ${status} ${data?.error?.code ?? ""}`;
    wrong.set(key, (wrong.get(key) ?? 0) + 1);
  }
  return { status, data };
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const think = () => pause(1000 + Math.random() * 2000);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const run = String(process.pid % 1000).padStart(3, "0");
const phoneOf = (n) => `9${run}${String(n).padStart(6, "0")}`;
const ipOf = (n) => `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;

async function login(n) {
  const phone = phoneOf(n), ip = ipOf(n);
  const a = await call("send login code", "POST", "/api/auth/send-otp", { ip, body: { phone } });
  if (!a.data?.demoOtp) return null;
  return (await call("log in", "POST", "/api/auth/verify-otp", { ip, body: { phone, otp: a.data.demoOtp, otpToken: a.data.otpToken } })).data?.token;
}
const address = { address: "1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod" } };

const admin = (await call("admin login", "POST", "/api/admin/login", { body: { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" } })).data?.token;
if (!admin) {
  console.error("Could not log in as admin on this copy.");
  process.exit(1);
}
await call("admin settings", "PATCH", "/api/admin/settings", { token: admin, body: { openHour: 0, closeHour: 0, forceClosed: false } });
const items = (await call("products", "GET", "/api/products?inStock=1&limit=30")).data.items;
for (const p of items) await call("set stock", "PUT", `/api/admin/products/${p.id}/stock`, { token: admin, body: { qty: 100000 } });

let n = 0;
const until = Date.now() + SECONDS * 1000;
let orders = 0;
async function customer(start) {
  await pause(start);
  while (Date.now() < until) {
    const me = ++n;
    await call("home page", "GET", "/");
    await Promise.all([call("catalogue", "GET", "/api/catalog"), call("store open?", "GET", "/api/store?areaId=vuyyuru")]);
    await think();
    await call("products", "GET", `/api/products?q=${pick(["rice", "milk", "dal", "oil"])}&limit=20`);
    await think();
    const cart = { [pick(items).id]: 1, [pick(items).id]: 2 };
    await call("cart total", "POST", "/api/cart/quote", { body: { items: cart, ...address } });
    if (Date.now() > until) return;
    const token = await login(me);
    if (!token) continue;
    await think();
    const o = await call("place order", "POST", "/api/orders", { token, body: { items: cart, ...address } });
    if (!o.data?.order) continue;
    orders++;
    for (let i = 0; i < 2 && Date.now() < until; i++) {
      await think();
      await call("track order", "GET", `/api/orders/${o.data.order.id}`, { token });
    }
  }
}
async function shopkeeper() {
  while (Date.now() < until) {
    await call("admin: orders", "GET", "/api/admin/orders?limit=100", { token: admin });
    await call("admin: dashboard", "GET", "/api/admin/dashboard", { token: admin });
    await pause(5000);
  }
}
const began = Date.now();
await Promise.all([...Array.from({ length: USERS }, () => customer(Math.random() * Math.min(8000, SECONDS * 250))), shopkeeper(), shopkeeper()]);
const secs = (Date.now() - began) / 1000;

const at = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))];
let calls = 0, bad = 0;
console.log(`${USERS} customers at once for ${Math.round(secs)} s\n`);
console.log("request".padEnd(20), "count".padStart(7), "failed".padStart(7), "usual ms".padStart(9), "95% ms".padStart(8), "slowest".padStart(8));
for (const [name, s] of stats) {
  s.times.sort((a, b) => a - b);
  calls += s.times.length;
  bad += s.bad;
  console.log(name.padEnd(20), String(s.times.length).padStart(7), String(s.bad).padStart(7), at(s.times, 0.5).toFixed(0).padStart(9), at(s.times, 0.95).toFixed(0).padStart(8), s.times.at(-1).toFixed(0).padStart(8));
}
console.log(`\n${calls} requests (${(calls / secs).toFixed(0)} a second), ${bad} failed, ${orders} orders`);
for (const [k, v] of wrong) console.log(`  ${v} x ${k}`);

// ---------- The last 10 of a product, 60 customers at the same moment ----------

const last = items[0].id;
await call("set stock", "PUT", `/api/admin/products/${last}/stock`, { token: admin, body: { qty: 10 } });
const crowd = (await Promise.all(Array.from({ length: 60 }, (_, i) => login(500_000 + i)))).filter(Boolean);
const got = await Promise.all(crowd.map((token) => call("rush", "POST", "/api/orders", { token, body: { items: { [last]: 1 }, ...address }, okay: ["out_of_stock"] })));
const sold = got.filter((r) => r.status === 201).length;
const refused = got.filter((r) => r.data?.error?.code === "out_of_stock").length;
console.log(`\nLast 10 in stock, ${crowd.length} customers at once: ${sold} got it, ${refused} were told it is sold out.`);
const fine = bad === 0 && crowd.length === 60 && sold === 10 && refused === 50;
console.log(fine ? "✓ No failures and nothing sold twice" : "✗ See above");
process.exit(fine ? 0 : 1);
