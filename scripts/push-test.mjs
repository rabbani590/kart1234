// Alerts on phones, against a stand-in for Google's Firebase that this script runs on port 4011.
// Start the app like this in one terminal, then run it with the same key in another:
//   export FIREBASE_PRIVATE_KEY="$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048)"
//   SAMPLE_DATA=on FIREBASE_API_URL=http://localhost:4011 FIREBASE_PROJECT_ID=demo FIREBASE_CLIENT_EMAIL=a@demo.test npm run dev
//   node scripts/push-test.mjs [http://localhost:3000]
import { createPublicKey, createVerify } from "node:crypto";
import http from "node:http";

const BASE = process.argv[2] ?? "http://localhost:3000";
const publicKey = createPublicKey(process.env.FIREBASE_PRIVATE_KEY.replace(/^"|"$/g, "").replace(/\\n/g, "\n"));
let failed = 0;
function check(name, cond, extra) {
  if (!cond) failed++;
  console.log(`${cond ? "✓" : "✗"} ${name}`, cond || extra === undefined ? "" : JSON.stringify(extra));
}

// ---------- The stand-in ----------
let sent = [];
const gone = new Set(); // phones where the app was removed
const fake = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (req.url === "/token") {
    const [head, claims, sign] = new URLSearchParams(raw).get("assertion").split(".");
    const good = createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(publicKey, sign, "base64url");
    const c = JSON.parse(Buffer.from(claims, "base64url"));
    return good && c.iss === "a@demo.test" && c.scope.endsWith("firebase.messaging") ? send(200, { access_token: "T", expires_in: 3600 }) : send(401, { error: "invalid_grant" });
  }
  if (req.url !== "/v1/projects/demo/messages:send" || req.headers.authorization !== "Bearer T") return send(401, {});
  const { message } = JSON.parse(raw);
  if (gone.has(message.token)) return send(404, { error: { details: [{ errorCode: "UNREGISTERED" }] } });
  sent.push(message);
  send(200, { name: "x" });
});
await new Promise((r) => fake.listen(4011, r));

function client() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) });
    for (const c of res.headers.getSetCookie()) cookie = [cookie, c.split(";")[0]].filter(Boolean).join("; ");
    return { status: res.status, data: await res.json().catch(() => null) };
  };
}
/** What each phone got from doing something. Alerts go out just after the answer. */
async function got(doIt) {
  sent = [];
  const result = await doIt();
  await new Promise((r) => setTimeout(r, 1500));
  return { result, to: (token) => sent.filter((m) => m.token === token) };
}
const channel = (m) => m?.android.notification.channel_id;
const telugu = (m) => /[\u0C00-\u0C7F]/.test(m?.notification.title);

try {
  const [admin, shopper, rider, owner] = [client(), client(), client(), client()];
  let r = await shopper("GET", "/api/health");
  check("the site says alerts are on", r.data.push === "on", r.data);
  await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
  await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });
  await admin("PUT", "/api/admin/products/1/stock", { qty: 100 });

  const id = Math.random().toString(36).slice(2);
  const [customerPhone, riderPhone, ownerPhone] = [`customer-${id}`, `rider-${id}`, `owner-${id}`];
  const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
  await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken });
  await shopper("POST", "/api/me/devices", { token: customerPhone, platform: "android", lang: "te" });
  const riderId = (await admin("POST", "/api/admin/riders", { name: "Alert Rider", phone: "9" + phone.slice(1), pin: "4821" })).data.rider.id;
  await rider("POST", "/api/rider/login", { riderId, pin: "4821" });
  await rider("POST", "/api/rider/devices", { token: riderPhone, platform: "android", lang: "te" });
  await rider("PATCH", "/api/rider/me", { online: true });
  r = await owner("POST", "/api/owner/login", { phone: process.env.OWNER_PHONE || "9000000001", password: process.env.OWNER_PASSWORD || "owner1234" });
  check("store logs in", r.status === 200, r.data);
  await owner("POST", "/api/owner/devices", { token: ownerPhone, platform: "android", lang: "en" });

  const order = () => shopper("POST", "/api/orders", { items: { 1: 1 }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod" } });
  let g = await got(order);
  const o = g.result.data.order;
  check("an order is placed", !!o?.id, g.result.data);
  let m = g.to(ownerPhone);
  check("the store gets one ringing alert that opens the order", m.length === 1 && channel(m[0]) === "new_orders" && m[0].android.priority === "HIGH" && m[0].data.kind === "owner_order" && m[0].data.orderId === o.id, m);
  m = g.to(customerPhone);
  check("the customer gets one in Telugu", m.length === 1 && telugu(m[0]) && channel(m[0]) === "orders" && m[0].data.orderId === o.id, m);
  check("the rider hears nothing yet", g.to(riderPhone).length === 0);

  g = await got(() => owner("POST", `/api/owner/orders/${o.id}/status`, { status: "accepted" }));
  m = g.to(riderPhone);
  check("the rider gets a ringing alert, dropped after 15 minutes", m.length === 1 && telugu(m[0]) && channel(m[0]) === "new_orders" && m[0].android.ttl === "900s" && m[0].data.event === "new_order", m);
  await rider("POST", `/api/rider/orders/${o.id}/accept`);
  await owner("POST", `/api/owner/orders/${o.id}/status`, { status: "picking" });
  g = await got(() => owner("POST", `/api/owner/orders/${o.id}/status`, { status: "packed" }));
  check("the rider hears that the bag is ready", g.to(riderPhone)[0]?.data.event === "bag_ready", g.to(riderPhone));

  g = await got(() => rider("POST", "/api/rider/logout", { deviceToken: riderPhone }));
  gone.add(ownerPhone);
  await got(order); // Firebase says the store's app was removed
  gone.clear();
  g = await got(order);
  check("a removed app is forgotten", g.to(ownerPhone).length === 0, g.to(ownerPhone));
  g = await got(() => owner("POST", `/api/owner/orders/${g.result.data.order.id}/status`, { status: "accepted" }));
  check("no alerts after logging out", g.to(riderPhone).length === 0, g.to(riderPhone));
  g = await got(() => admin("POST", "/api/admin/notifications", { title: "Sale", body: "Today only" }));
  check("no offers to a customer who did not ask for them", g.to(customerPhone).length === 0);
  await shopper("POST", "/api/me/devices", { token: customerPhone, platform: "android", lang: "en", offers: true });
  g = await got(() => admin("POST", "/api/admin/notifications", { title: "Sale", body: "Today only" }));
  check("offers to one who did", channel(g.to(customerPhone)[0]) === "offers", g.to(customerPhone));
} catch (e) {
  failed++;
  console.error(e);
}
fake.close();
console.log(failed ? `\n${failed} failed` : "\nAll passed");
process.exit(failed ? 1 : 0);
