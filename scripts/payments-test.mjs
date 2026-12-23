// Real SMS login and real online payment, against stand-ins for Message Central and Cashfree that
// this script runs on port 4010. Start the app like this, then run: node scripts/payments-test.mjs
//   SAMPLE_DATA=on MESSAGECENTRAL_API_URL=http://localhost:4010/sms MESSAGECENTRAL_CUSTOMER_ID=C-1 MESSAGECENTRAL_PASSWORD=pw \
//   CASHFREE_API_URL=http://localhost:4010/pg CASHFREE_APP_ID=app1 CASHFREE_SECRET_KEY=secret1 npm run dev
import http from "node:http";

const BASE = process.argv[2] ?? "http://localhost:3000";
let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) passed++;
  else failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`, cond || extra === undefined ? "" : JSON.stringify(extra));
}

// ---------- Stand-ins ----------
const codes = new Map(); // verificationId -> { code, used }
const orders = new Map(); // order_id -> Cashfree order
let smsDown = false;
const refunds = new Map(); // refund_id -> Cashfree refund
let refundsDown = false;

const fake = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const url = new URL(req.url, "http://x");
  const q = url.searchParams;
  const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (url.pathname === "/sms/auth/v1/authentication/token") {
    return q.get("customerId") === "C-1" && q.get("key") === Buffer.from("pw").toString("base64") ? send(200, { status: 200, token: "T" }) : send(401, { status: 401 });
  }
  if (url.pathname.startsWith("/sms/")) {
    if (req.headers.authtoken !== "T") return send(401, { responseCode: 401 });
    if (url.pathname.endsWith("/send")) {
      if (smsDown) return send(200, { responseCode: 800, message: "MAXIMUM_LIMIT_REACHED", data: null });
      const id = String(codes.size + 100);
      codes.set(id, { code: "482913", phone: q.get("mobileNumber"), length: q.get("otpLength") });
      return send(200, { responseCode: 200, message: "SUCCESS", data: { verificationId: id, responseCode: "200", timeout: "60" } });
    }
    const c = codes.get(q.get("verificationId"));
    const answer = !c ? 505 : c.used ? 703 : c.code !== q.get("code") ? 702 : 200;
    if (answer === 200) c.used = true;
    return send(200, { responseCode: answer, data: { responseCode: String(answer), verificationStatus: answer === 200 ? "VERIFICATION_COMPLETED" : "VERIFICATION_FAILED" } });
  }
  if (req.headers["x-client-id"] !== "app1" || req.headers["x-client-secret"] !== "secret1") return send(401, { message: "authentication Failed" });
  const back = /\/orders\/([^/]+)\/refunds(?:\/([^/]+))?$/.exec(url.pathname);
  if (back) {
    if (refundsDown) return send(500, { code: "api_error" });
    if (req.method === "GET") return refunds.has(back[2]) ? send(200, refunds.get(back[2])) : send(404, { code: "refund_not_found" });
    const x = { ...JSON.parse(raw), order_id: back[1], refund_status: "PENDING" };
    if (refunds.has(x.refund_id)) return send(409, { code: "refund_already_exists" });
    refunds.set(x.refund_id, x);
    return send(200, x);
  }
  if (req.method === "POST") {
    const o = { ...JSON.parse(raw), order_status: "ACTIVE", payment_session_id: "session_x" };
    orders.set(o.order_id, o);
    return send(200, o);
  }
  const o = orders.get(url.pathname.split("/").pop());
  return o ? send(200, o) : send(404, { code: "order_not_found" });
});
await new Promise((r) => fake.listen(4010, r));

function client() {
  let token = "";
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  call.use = (t) => (token = t);
  return call;
}
const code = (r) => r.data?.error?.code;
const anon = client();
const admin = client();
const newPhone = () => "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const webhook = (id) => anon("POST", "/api/payments/webhook", { type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: id }, payment: { payment_status: "SUCCESS" } } });
const look = async (id) => (await anon("GET", `/api/payments/${id}`)).data?.payment;

try {
  // ---------- Login ----------
  let r = await anon("GET", "/api/health");
  check("the site says SMS and payments are real", r.data.otpMode === "sms" && r.data.payments === "gateway", r.data);
  const phone = newPhone();
  r = await anon("POST", "/api/auth/send-otp", { phone });
  check("a code is texted and not shown", r.status === 200 && r.data.demoOtp === undefined && !JSON.stringify(r.data).includes("482913") && r.data.resendIn === 60, r.data);
  check("six digits, to the right phone", [...codes.values()].at(-1).phone === phone && [...codes.values()].at(-1).length === "6");
  const { otpToken } = r.data;
  const login = (otp, p = phone) => anon("POST", "/api/auth/verify-otp", { phone: p, otp, otpToken });
  check("a wrong code is refused", code(await login("111111")) === "otp_wrong");
  check("the code doesn't work for another phone", code(await login("482913", newPhone())) === "otp_session");
  r = await login("482913");
  check("the right code logs in", r.status === 200 && r.data.user.phone === phone, r.data);
  const c = client();
  c.use(r.data.token);
  check("a code works once", code(await login("482913")) === "otp_used");
  const guess = newPhone();
  const t2 = (await anon("POST", "/api/auth/send-otp", { phone: guess })).data.otpToken;
  const tries = await Promise.all(Array.from({ length: 12 }, (_, i) => anon("POST", "/api/auth/verify-otp", { phone: guess, otp: String(100000 + i), otpToken: t2 })));
  check("many guesses at once stop at 5", tries.filter((x) => code(x) === "otp_wrong").length === 5 && tries.filter((x) => code(x) === "otp_locked").length === 7, tries.map(code));
  smsDown = true;
  check("no SMS balance: a clear error, no code shown", code(await anon("POST", "/api/auth/send-otp", { phone: newPhone() })) === "sms_failed");
  smsDown = false;

  // ---------- Paying for an order ----------
  admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
  await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });
  const stock = (id, qty) => admin("PUT", `/api/admin/products/${id}/stock`, { qty });
  for (const id of [11, 1]) await stock(id, 500);
  const order = { items: { 11: 2, 1: 1 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165" };
  const start = (o = order) => c("POST", "/api/payments", { purpose: "order", order: o });
  const mine = async () => (await c("GET", "/api/orders")).data.orders;
  const wallet = async () => (await c("GET", "/api/me/wallet")).data.balance;

  for (const kind of ["upi", "card", "netbanking", "wallet"]) check(`an order can't just say "${kind}" was paid`, code(await c("POST", "/api/orders", { ...order, payment: { kind } })) === "payment_first");
  check("nor that it was paid online", code(await c("POST", "/api/orders", { ...order, payment: { kind: "online" } })) === "bad_payment");
  check("no free wallet money", code(await c("POST", "/api/me/wallet/topup", { amount: 500 })) === "payment_first");
  check("a payment needs a login", (await anon("POST", "/api/payments", { purpose: "wallet", amount: 100 })).status === 401);
  check("a wrong total is refused before paying", code(await start({ ...order, expectedTotal: 1 })) === "price_changed");
  check("too many items are refused before paying", code(await start({ ...order, items: { 11: 20, 1: 1, 2: 21 } })) !== undefined);

  r = await start();
  const p = r.data.payment;
  check("a payment starts", r.status === 201 && p.status === "pending" && p.sessionId === "session_x" && p.payUrl.endsWith(`/pay/${p.id}`), r.data);
  const cf = orders.get(p.id);
  check("Cashfree is asked for the server's total, and back to our page", cf.order_amount === p.amount && cf.order_currency === "INR" && cf.customer_details.customer_phone === phone && cf.order_meta.return_url.includes(`/pay/${p.id}`), cf);
  check("no order before the money comes", (await mine()).length === 0);
  await webhook(p.id);
  check("a forged webhook changes nothing", (await look(p.id)).status === "pending" && (await mine()).length === 0);
  cf.order_status = "PAID";
  cf.order_amount = 1;
  check("a wrong amount doesn't count", (await anon("GET", `/api/payments/${p.id}`)).status === 502);
  cf.order_amount = p.amount;
  await Promise.all([webhook(p.id), webhook(p.id), look(p.id), look(p.id), mine()]);
  const done = await look(p.id);
  const list = await mine();
  check("paid: one order, however many ask at once", done.status === "done" && list.length === 1 && list[0].id === done.orderId, { done, n: list.length });
  check("the order is paid, with the amount paid", list[0].paid && list[0].total === p.amount && list[0].payment === "Paid online" && list[0].paymentKind === "online" && list[0].paymentId === undefined, list[0]);
  r = await c("POST", `/api/orders/${done.orderId}/cancel`, { reason: "x" });
  check("cancelling sends the money back to the bank, not to the wallet", r.data.order.cancel.refund === p.amount && r.data.order.cancel.refundTo === "source" && (await wallet()) === 0, r.data);
  const of = async (id) => (await c("GET", `/api/orders/${id}`)).data.order;
  const until = async (id, status) => {
    for (let i = 0; i < 50; i++) {
      const o = await of(id);
      if (o.bankRefunds?.at(-1)?.status === status) return o;
      await new Promise((r) => setTimeout(r, 100));
    }
    return of(id);
  };
  let o = await until(done.orderId, "sent");
  const sent = [...refunds.values()];
  check("Cashfree is asked once, for the full amount, on the right payment", sent.length === 1 && sent[0].refund_amount === p.amount && sent[0].order_id === p.id && sent[0].refund_id.length <= 40 && o.bankRefunds[0].status === "sent", { sent, o: o.bankRefunds });
  check("the customer isn't shown our inner numbers", o.refundDue === undefined && o.paymentId === undefined);
  await webhook(p.id);
  check("a forged webhook doesn't finish a refund", (await of(done.orderId)).bankRefunds[0].status === "sent");
  sent[0].refund_status = "SUCCESS";
  await Promise.all([webhook(p.id), webhook(p.id)]);
  check("the refund went through", (await of(done.orderId)).bankRefunds[0].status === "done" && refunds.size === 1 && (await wallet()) === 0);
  check("it can't be cancelled again", code(await c("POST", `/api/orders/${done.orderId}/cancel`, { reason: "x" })) === "already_cancelled");

  // Items missing at packing, then a request the store approves.
  const paidOrder = async () => {
    const q = (await start()).data.payment;
    orders.get(q.id).order_status = "PAID";
    return { pay: q, id: (await look(q.id)).orderId };
  };
  const m = await paidOrder();
  const full = await of(m.id);
  const price = (id) => full.lines.find((l) => l.productId === id).price;
  refundsDown = true;
  await admin("POST", `/api/admin/orders/${m.id}/status`, { status: "accepted" });
  await admin("PUT", `/api/staff/orders/${m.id}/packing`, { lines: { 11: { picked: 1, missing: 1 }, 1: { picked: 1 } } });
  r = await admin("POST", `/api/admin/orders/${m.id}/status`, { status: "packed" });
  check("a missing item is refunded to the bank", r.status === 200 && r.data.order.packRefund === price(11) && r.data.order.bankRefunds?.[0]?.amount === price(11), r.data);
  await new Promise((r) => setTimeout(r, 700));
  o = await of(m.id);
  check("while Cashfree is down the refund waits", o.bankRefunds[0].status === "waiting" && o.bankRefunds[0].tries >= 1, o.bankRefunds);
  refundsDown = false;
  await webhook(m.pay.id);
  check("and is sent later, once", (await of(m.id)).bankRefunds[0].status === "sent" && refunds.size === 2);
  await admin("POST", `/api/admin/orders/${m.id}/status`, { status: "delivered" });
  r = await c("POST", `/api/orders/${m.id}/issues`, { productId: 1, qty: 1, kind: "damaged" });
  check("a reported item waits for the store: nothing is sent", r.data.issue?.status === "review" && refunds.size === 2 && (await of(m.id)).bankRefunds.length === 1, r.data);
  const answer = () => admin("POST", `/api/admin/orders/${m.id}/issues/${r.data.issue.id}`, { action: "approve" });
  const answers = await Promise.all([answer(), answer()]);
  o = await until(m.id, "sent");
  check("approved once: the bank gets it once", answers.filter((x) => x.status === 200).length === 1 && o.bankRefunds.length === 2 && o.bankRefunds[1].amount === price(1) && refunds.size === 3, { a: answers.map((x) => [x.status, x.data?.error]), b: o.bankRefunds });
  refunds.get(o.bankRefunds[1].id).refund_status = "CANCELLED";
  await Promise.all([webhook(m.pay.id), webhook(m.pay.id)]);
  check("the bank refuses: the money is in the wallet, once", (await of(m.id)).bankRefunds[1].status === "wallet" && (await wallet()) === price(1), { w: await wallet() });
  check("and the customer is told", (await c("GET", "/api/me/notifications")).data.notifications.some((n) => n.title === "Refund in your Pakkinti wallet"));
  check("never more than was paid", [...refunds.values()].filter((x) => x.order_id === m.pay.id).reduce((n, x) => n + x.refund_amount, 0) <= m.pay.amount);
  const spare = await wallet();

  // ---------- When it doesn't go to plan ----------
  const a = (await start()).data.payment;
  await stock(1, 0);
  orders.get(a.id).order_status = "PAID";
  r = await look(a.id);
  check("sold out after paying: the money is in the wallet, once", r.status === "wallet" && /sold out/.test(r.message) && (await look(a.id)).status === "wallet" && (await wallet()) === spare + a.amount, r);
  check("sold out is noticed before paying too", code(await start()) === "out_of_stock");
  await stock(1, 500);
  const b = (await start()).data.payment;
  orders.get(b.id).order_status = "EXPIRED";
  check("not paid in time", (await look(b.id)).status === "failed");
  orders.get(b.id).order_status = "PAID";
  await webhook(b.id);
  check("money that comes late goes to the wallet, with no surprise order", (await look(b.id)).status === "wallet" && (await wallet()) === spare + a.amount + b.amount && (await mine()).length === 2);
  const never = (await start()).data.payment;
  orders.get(never.id).order_status = "PAID";
  check("paid but never came back: found when the orders are opened", (await mine()).length === 3 && (await look(never.id)).status === "done");

  // ---------- Ordered with neighbours ----------
  const ph = newPhone();
  const tk = (await anon("POST", "/api/auth/send-otp", { phone: ph })).data.otpToken;
  const next = client();
  next.use((await anon("POST", "/api/auth/verify-otp", { phone: ph, otp: "482913", otpToken: tk })).data.token);
  const group = async () => (await next("POST", "/api/together", { areaId: "vuyyuru-town" })).data.group.code;
  const g1 = await group();
  const shared = { ...order, items: { 11: 2 }, areaId: "vuyyuru-town", together: g1 };
  await next("POST", "/api/orders", { ...shared, payment: { kind: "cod" } });
  const n1 = (await start(shared)).data.payment;
  orders.get(n1.id).order_status = "PAID";
  const near = (await look(n1.id)).orderId;
  const kept = await wallet();
  await next("POST", `/api/together/${g1}/close`);
  o = await until(near, "sent");
  check("neighbours: 12 of the 25 goes back to the bank, once", o.together.homes === 2 && o.delivery === 13 && o.total === n1.amount - 12 && o.bankRefunds.length === 1 && [...refunds.values()].filter((x) => x.order_id === n1.id).map((x) => x.refund_amount).join() === "12" && (await wallet()) === kept, o);
  r = await admin("POST", `/api/admin/orders/${near}/cancel`, { reason: "x" });
  await until(near, "sent");
  check("the store cancels: the rest goes back, not more", [...refunds.values()].filter((x) => x.order_id === n1.id).reduce((n, x) => n + x.refund_amount, 0) === n1.amount, r.data);
  const g2 = await group();
  const n2 = (await start({ ...shared, together: g2 })).data.payment;
  await next("POST", `/api/together/${g2}/close`);
  orders.get(n2.id).order_status = "PAID";
  o = await of((await look(n2.id)).orderId);
  check("paid after it closed: an order of its own at the price paid", o?.together.homes === 1 && o.total === n2.amount && !o.bankRefunds, o);
  check("a closed one is refused before paying", code(await start({ ...shared, together: g2 })) === "together_closed");

  // ---------- Wallet and khata ----------
  const before = await wallet();
  const w = (await c("POST", "/api/payments", { purpose: "wallet", amount: 250 })).data.payment;
  orders.get(w.id).order_status = "PAID";
  await Promise.all([webhook(w.id), look(w.id), look(w.id)]);
  check("wallet money is added once", (await look(w.id)).status === "done" && (await wallet()) === before + 250);
  r = await c("POST", "/api/orders", { ...order, payment: { kind: "kart_wallet" } });
  check("and it buys an order", r.status === 201 && (await wallet()) === before + 250 - r.data.order.total, r.data);
  r = await c("POST", `/api/orders/${r.data.order.id}/cancel`, { reason: "x" });
  check("an order paid from the wallet is refunded to the wallet", r.data.order.cancel.refundTo === "wallet" && (await wallet()) === before + 250, r.data);
  check("nothing to pay on the khata", code(await c("POST", "/api/payments", { purpose: "khata", amount: 50 })) === "nothing_due");
  await c("POST", "/api/me/khata", { name: "Test Person" });
  const uid = (await c("GET", "/api/auth/me")).data.user.id;
  await admin("PATCH", `/api/admin/khata/${uid}`, { action: "approve" });
  await c("POST", "/api/orders", { ...order, payment: { kind: "khata" } });
  const due = (await c("GET", "/api/me/khata")).data.khata.due;
  const k = (await c("POST", "/api/payments", { purpose: "khata", amount: due })).data.payment;
  orders.get(k.id).order_status = "PAID";
  await Promise.all([look(k.id), webhook(k.id)]);
  r = (await c("GET", "/api/me/khata")).data.khata;
  check("khata dues are paid once", due > 0 && r.due === 0 && r.advance === 0 && r.payments.length === 1, { due, r });
  r = await anon("GET", "/api/app/config?platform=android");
  check("the apps are told, and old apps aren't offered it", r.data.payments.online === true && r.data.payments.methods.map((m) => m.kind).join() === "kart_wallet,cod,khata", r.data.payments);
  check("an unknown payment", (await anon("GET", "/api/payments/pay_0")).status === 404);
} catch (e) {
  failed++;
  console.error(e);
}
fake.close();
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
