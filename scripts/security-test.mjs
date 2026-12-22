// Security checks: refunds paid twice, misleading payment labels, forged and guessed logins.
//   node scripts/security-test.mjs [http://localhost:3000]           against the demo logins
//   node scripts/security-test.mjs http://localhost:3001 --live      against a server started with
//     ADMIN_PASSWORD=live-pass-1 PAYMENTS_MODE=live, and no KART_SECRET, STAFF_PINS or OWNER_*
// It locks logins on purpose: restart the server before running it or another suite again.
import { createHmac } from "node:crypto";

const args = process.argv.slice(2);
const LIVE = args.includes("--live");
const BASE = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`, cond || extra === undefined ? "" : JSON.stringify(extra));
}
function client(headers = {}) {
  let token = "";
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", ...headers, ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, headers: res.headers, data: await res.json().catch(() => null) };
  };
  call.use = (t) => (token = t);
  return call;
}
const code = (r) => r.data?.error?.code;
const anon = client();
async function customer() {
  const c = client();
  const phone = "7" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const o = (await c("POST", "/api/auth/send-otp", { phone })).data;
  const v = (await c("POST", "/api/auth/verify-otp", { phone, otp: o.demoOtp, otpToken: o.otpToken })).data;
  c.use(v.token);
  c.id = v.user.id;
  return c;
}
/** An admin token signed with the secret that is public on GitHub. */
function forged(extra = {}) {
  const now = Date.now();
  const body = Buffer.from(JSON.stringify({ kind: "staff", sub: "admin", name: "x", role: "admin", iat: now, exp: now + 3600_000, ...extra })).toString("base64url");
  return `${body}.${createHmac("sha256", "kart-dev-secret-change-me").update(body).digest("base64url")}`;
}
const place = (c, kind, body = {}) =>
  c("POST", "/api/orders", { items: { 11: 2, 1: 1 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind }, ...body });

const admin = client();
let r = await admin("POST", "/api/admin/login", LIVE ? { email: "admin@pakkintibasket.in", password: "live-pass-1" } : { email: "admin@pakkintibasket.in", password: "basket1234" });
check("admin logs in", r.status === 200, r.data);
admin.use(r.data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });
for (const id of [11, 1]) await admin("PUT", `/api/admin/products/${id}/stock`, { qty: 500 });

r = await anon("GET", "/api/health");
check("health shows no customer or order counts", r.data.ok && r.data.users === undefined && r.data.orders === undefined, r.data);
check("security headers", r.headers.get("x-frame-options") === "SAMEORIGIN" && r.headers.get("cache-control")?.includes("no-store"), [...r.headers]);

if (LIVE) {
  const f = client();
  f.use(forged());
  check("a token signed with the public demo secret is refused", (await f("GET", "/api/admin/orders")).status === 401);
  check("demo admin password refused", code(await anon("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })) === "bad_login");
  check("demo packer PIN is off", code(await anon("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })) === "staff_login_off");
  check("demo owner login is off", (await anon("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).status === 503);
  check("demo rider login is off", (await anon("POST", "/api/rider/login", { riderId: "RD01", pin: "1234" })).status >= 400);
  const c = await customer();
  check("no free wallet money", code(await c("POST", "/api/me/wallet/topup", { amount: 500 })) === "payments_not_ready");
  for (const k of ["upi", "card", "netbanking", "wallet"]) check(`no unpaid "${k}" orders`, code(await place(c, k)) === "payments_not_ready");
  check("cash on delivery works", (await place(c, "cod")).status === 201);
  r = await anon("GET", "/api/app/config?platform=android");
  check("apps are told which payments work", r.data.payments.methods.map((m) => m.kind).join() === "kart_wallet,cod,khata", r.data.payments);
} else {
  const c = await customer();
  const wallet = async () => (await c("GET", "/api/me/wallet")).data.balance;
  const status = (id, s) => admin("POST", `/api/admin/orders/${id}/status`, { status: s });
  const pack = (id) => admin("PUT", `/api/staff/orders/${id}/packing`, { lines: { 11: { picked: 1, missing: 1 }, 1: { picked: 1 } } });

  // Packed with one item missing (refunded), then cancelled by the store.
  let o = (await place(c, "upi")).data.order;
  const milk = o.lines.find((l) => l.productId === 11).price;
  await pack(o.id);
  await status(o.id, "packed");
  check("missing item refunded at packing", (await wallet()) === milk, await wallet());
  r = await admin("POST", `/api/admin/orders/${o.id}/cancel`, {});
  check("cancelling after packing refunds the rest, not all again", (await wallet()) === o.total && r.data.order.cancel.refund === o.total - milk, { wallet: await wallet(), total: o.total });

  // The same with khata: nothing may be left as credit.
  await c("POST", "/api/me/khata", { name: "Khata Test" });
  await admin("PATCH", `/api/admin/khata/${c.id}`, { action: "approve" });
  o = (await place(c, "khata")).data.order;
  await pack(o.id);
  await status(o.id, "packed");
  check("khata dues go down by the missing item", (await c("GET", "/api/me/khata")).data.khata.due === o.total - milk);
  await admin("POST", `/api/admin/orders/${o.id}/cancel`, {});
  r = (await c("GET", "/api/me/khata")).data.khata;
  check("cancelled khata order leaves no dues and no free credit", r.due === 0 && r.advance === 0, r);

  // Delivered with one unit missing: that unit can't be claimed again.
  o = (await place(c, "upi")).data.order;
  await pack(o.id);
  await status(o.id, "packed");
  await status(o.id, "delivered");
  const before = await wallet();
  check("can't claim the refunded unit too", code(await c("POST", `/api/orders/${o.id}/issues`, { productId: 11, qty: 2, kind: "missing" })) === "already_reported");
  r = await c("POST", `/api/orders/${o.id}/issues`, { productId: 11, qty: 1, kind: "damaged" });
  check("a report pays nothing until the store approves it", r.status === 201 && r.data.issue.status === "review" && (await wallet()) === before, r.data);
  const answer = `/api/admin/orders/${o.id}/issues/${r.data.issue.id}`;
  check("a customer can't approve their own refund", (await c("POST", answer, { action: "approve" })).status === 401);
  await admin("POST", answer, { action: "approve" });
  check("the delivered unit can be claimed once", (await wallet()) === before + milk && code(await admin("POST", answer, { action: "approve" })) === "already_answered");
  check("and not twice", code(await c("POST", `/api/orders/${o.id}/issues`, { productId: 11, kind: "missing" })) === "already_reported");

  // Each coupon once per customer
  const e = await customer();
  const withCoupon = () => place(e, "cod", { coupon: "FREEDEL" });
  let two = await Promise.all([withCoupon(), withCoupon()]);
  check("two orders at once can't both use a coupon", two.filter((x) => x.status === 201).length === 1 && two.some((x) => code(x) === "coupon_used"), two.map((x) => x.data));
  check("a used coupon is refused in the bill too", code(await e("POST", "/api/cart/quote", { items: { 11: 2 }, coupon: "freedel" })) === "coupon_used");
  check("the coupon list marks it as used", (await e("GET", "/api/coupons")).data.coupons.filter((x) => x.used).map((x) => x.code).join() === "FREEDEL");
  await e("POST", `/api/orders/${two.find((x) => x.status === 201).data.order.id}/cancel`, {});
  check("a cancelled order gives the coupon back", (await withCoupon()).status === 201);

  // Labels and quantities
  r = await place(c, "cod", { payment: { kind: "cod", label: "UPI · PhonePe (paid)" } });
  check("a cash order can't be labelled as paid", r.data.order.payment === "Cash on delivery" && !r.data.order.paid, r.data);
  r = await place(c, "cod", { payment: { kind: "cod", label: "Pay by UPI on delivery" } });
  check("UPI at the door keeps its label", r.data.order.payment === "Pay by UPI on delivery");
  r = await place(c, "cod", { items: [{ productId: 1, qty: 20 }, { productId: 1, qty: 20 }] });
  check("listing a product twice doesn't pass the 20 limit", r.status === 400, r.data);

  // Other people's data
  const d = await customer();
  check("another customer can't open, cancel or track the order", (await Promise.all([d("GET", `/api/orders/${o.id}`), d("POST", `/api/orders/${o.id}/cancel`, {}), d("GET", `/api/orders/${o.id}/rider`)])).every((x) => x.status === 404));
  check("a customer login opens no store, owner or rider pages", (await Promise.all(["/api/admin/orders", "/api/owner/home", "/api/rider/me"].map((p) => d("GET", p)))).every((x) => x.status === 401));
  const old = client();
  old.use(forged());
  check("a staff token without the current login's mark is refused", (await old("GET", "/api/admin/orders")).status === 401);

  // Guessing
  let codes = [];
  const bad = client({ "x-forwarded-for": "203.0.113.5" });
  for (let i = 0; i < 6; i++) codes.push(code(await bad("POST", "/api/staff/login", { staffId: "PK02", pin: "0000" })));
  check("packer PIN locks after 5 wrong tries", codes.join() === "bad_login,bad_login,bad_login,bad_login,bad_login,login_locked", codes);
  check("the right PIN doesn't get through the lock", code(await bad("POST", "/api/staff/login", { staffId: "PK02", pin: "1234" })) === "login_locked");
  check("another packer on the same Wi-Fi still gets in", (await bad("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })).status === 200);
  codes = await Promise.all(Array.from({ length: 20 }, () => client({ "x-forwarded-for": "203.0.113.6" })("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "guess" })));
  check("20 admin guesses at once: only 5 are looked at", codes.filter((x) => x.status === 401).length === 5, codes.map((x) => x.status));
  // Many addresses, one packer: stops at 100 a day, except where that packer has logged in before.
  const home = client({ "x-forwarded-for": "203.0.113.7" });
  await home("POST", "/api/staff/login", { staffId: "PK03", pin: "1234" });
  let looked = 0;
  for (let i = 0; i < 30; i++) {
    const x = client({ "x-forwarded-for": `198.51.100.${i}` });
    looked += (await Promise.all(Array.from({ length: 5 }, () => x("POST", "/api/staff/login", { staffId: "PK03", pin: "0000" })))).filter((y) => y.status === 401).length;
  }
  check("guessing from many addresses stops at 100 a day", looked === 100, looked);
  check("the real packer still gets in from the usual place", (await home("POST", "/api/staff/login", { staffId: "PK03", pin: "1234" })).status === 200);
}

console.log(`\n${passed} passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
