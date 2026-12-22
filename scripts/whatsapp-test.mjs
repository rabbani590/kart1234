// End-to-end check of WhatsApp ordering, without Meta: this script plays both the customer
// (signed webhooks) and WhatsApp's server (it catches the replies). Start the app with
//   WHATSAPP_TOKEN=test WHATSAPP_PHONE_NUMBER_ID=100 WHATSAPP_APP_SECRET=test-secret \
//   WHATSAPP_VERIFY_TOKEN=test-verify WHATSAPP_API_BASE=http://localhost:4010 npm run dev
// then: npm run test:whatsapp [http://localhost:3000]     (add --show to print the chat)
import { createHmac } from "node:crypto";
import { createServer } from "node:http";

const args = process.argv.slice(2);
const SHOW = args.includes("--show");
const BASE = args.find((a) => a.startsWith("http")) ?? "http://localhost:3000";
const URL_ = `${BASE}/api/whatsapp/webhook`;
const SECRET = "test-secret";
let passed = 0;
let sent = [];

const stub = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    sent.push(JSON.parse(body));
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ messages: [{ id: "wamid.out" }] }));
  });
});
await new Promise((r) => stub.listen(4010, r));

function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

const newPhone = () => "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
let phone = newPhone();
let n = 0;
const msgId = () => `wamid.${Date.now()}.${n++}`;

function envelope(message, { from = `91${phone}`, name = "Lakshmi", numberId = "100" } = {}) {
  const hidden = from.includes(".");
  return {
    object: "whatsapp_business_account",
    entry: [{ id: "1", changes: [{ field: "messages", value: {
      messaging_product: "whatsapp",
      metadata: { phone_number_id: numberId },
      contacts: [{ profile: { name }, ...(hidden ? { user_id: from } : { wa_id: from }) }],
      messages: [{ ...(hidden ? { from_user_id: from } : { from }), id: msgId(), timestamp: String(Math.floor(Date.now() / 1000)), ...message }],
    } }] }],
  };
}

async function post(body, signature) {
  const raw = JSON.stringify(body);
  const sig = signature ?? "sha256=" + createHmac("sha256", SECRET).update(raw).digest("hex");
  return fetch(URL_, { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": sig }, body: raw });
}

const flat = (m) => ({
  text: m.text?.body ?? m.interactive?.body?.text ?? "",
  type: m.interactive?.type ?? m.type,
  choices: m.interactive?.action?.buttons?.map((b) => b.reply) ?? m.interactive?.action?.sections?.[0].rows ?? [],
  to: m.to ?? m.recipient,
});

async function deliver(message, opts) {
  sent = [];
  const res = await post(envelope(message, opts));
  if (res.status !== 200) check("webhook answered 200", false, { status: res.status, body: await res.text() });
  const out = sent.map(flat);
  if (SHOW) for (const o of out) console.log(`\n${o.text}\n${o.choices.map((c) => `   [${c.title}]`).join("\n")}\n`);
  return out[0] ?? { text: "", choices: [] };
}
const type = (body, opts) => {
  if (SHOW) console.log(`\n>>> ${body}`);
  return deliver({ type: "text", text: { body } }, opts);
};
const tap = (choice, opts) => {
  if (SHOW) console.log(`\n>>> [tap] ${choice.title}`);
  return deliver({ type: "interactive", interactive: { type: "button_reply", button_reply: { id: choice.id, title: choice.title } } }, opts);
};
const pick = (r, start) => r.choices.find((c) => c.id.startsWith(start));

async function login(p) {
  const h = { "content-type": "application/json" };
  const otp = await (await fetch(`${BASE}/api/auth/send-otp`, { method: "POST", headers: h, body: JSON.stringify({ phone: p }) })).json();
  const s = await (await fetch(`${BASE}/api/auth/verify-otp`, { method: "POST", headers: h, body: JSON.stringify({ phone: p, otp: otp.demoOtp, otpToken: otp.otpToken }) })).json();
  return async (path) => (await fetch(BASE + path, { headers: { authorization: `Bearer ${s.token}` } })).json();
}

// ---- Connecting ----
let res = await fetch(`${URL_}?hub.mode=subscribe&hub.verify_token=test-verify&hub.challenge=12345`);
check("Meta can verify the webhook", res.status === 200 && (await res.text()) === "12345");
res = await fetch(`${URL_}?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`);
check("wrong verify token refused", res.status === 403);
res = await post(envelope({ type: "text", text: { body: "hi" } }), "sha256=" + "0".repeat(64));
check("message with a bad signature refused", res.status === 401 && !sent.length);
await type("hi", { numberId: "999" });
check("messages for another number ignored", !sent.length);

// ---- First order, in English ----
let r = await type("Hi");
check("greeting gets the welcome", /shopping list/.test(r.text) && pick(r, "lang:te"), r);
r = await type("Please send\n1. onion 2kg\n2. milk 1 litre\n3. kandipappu 1kg\n4. unicorn 2");
check("list is read", /Onion (2 kg × 1|1 kg × 2)/.test(r.text) && /Milk 1 L × 1/.test(r.text) && /Toor Dal 1 kg × 1/.test(r.text), r);
check("unknown item is reported", /Not found: unicorn/.test(r.text), r);
check("asks for the address before any order button", /pincode/.test(r.text) && !r.choices.length, r);
r = await type("cash");
check("can't order without an address", !/is placed/.test(r.text), r);
r = await type("H.No 4-12, Ramalayam Street, Hyderabad 500001");
check("address outside the area refused", /don't deliver there/.test(r.text), r);
r = await type("4-12 Ramalayam Street, near temple");
check("no pincode: asks for the area", r.type === "list" && r.choices.length === 4, r);
r = await tap(pick(r, "mandal:Vuyyuru"));
r = await tap(pick(r, "area:vuyyuru-kcp"));
const closed = /closed now/.test(r.text);
check("bill shows the address", /4-12 Ramalayam Street, near temple, KCP Colony, Vuyyuru, Andhra Pradesh 521165/.test(r.text), r);

r = await type("also 2 packets bread");
check("more items join the list", /Bread .*× 2/.test(r.text) && /Onion/.test(r.text), r);
r = await type("remove milk");
check("remove by name", !/Milk/.test(r.text) && /Bread/.test(r.text), r);
r = await type("bread = 1");
check("change a quantity", /Bread .*× 1/.test(r.text), r);
r = await type("thanks");
check("thanks needs no reply", r.text === "");
r = await tap({ id: "change", title: "Change" });
check("change menu lists the items", r.type === "list" && pick(r, "addr") && r.choices.filter((c) => c.id.startsWith("rm:")).length === 3, r);
const oldBill = await type("cart");
r = await type("1 kg sugar");

const long = await type(["rice 5 kg", "atta 5 kg", "salt", "tea powder", "ghee", "potato 1 kg", "tomato 1 kg", "curd", "eggs", "ginger", "garlic", "lemon", "chicken 1 kg", "coriander", "carrot", "cucumber", "coconut oil", "soap", "toothpaste", "detergent"].join("\n"));
check("long list still fits WhatsApp's limits", long.choices.length >= 1 && long.text.length <= 4096 && (long.type === "list" || long.text.length <= 1024), long);
r = await type("clear");
check("clear empties the list", /empty/.test(r.text), r);
r = await type("onion 2 kg, sugar 1 kg");

if (closed) {
  console.log("! store is closed right now, skipping the order checks");
} else {
  const api = await login(phone);
  r = await tap(pick(oldBill, "cash:"));
  check("button on an old bill doesn't order", /older bill/.test(r.text) && (await api("/api/orders")).orders.length === 0, r);
  const total = Number(r.text.match(/Total: ₹(\d+)/)[1]);
  const pay = pick(r, "upi:");

  // The same webhook twice, and a second tap, at the same moment.
  const twice = envelope({ type: "interactive", interactive: { type: "button_reply", button_reply: pay } });
  sent = [];
  await Promise.all([post(twice), post(twice), post(envelope({ type: "interactive", interactive: { type: "button_reply", button_reply: pay } }))]);
  let { orders } = await api("/api/orders");
  check("exactly one order from repeats and double taps", orders.length === 1 && sent.map(flat).filter((m) => /is placed/.test(m.text)).length === 1, { orders, sent: sent.map(flat) });
  const o = orders[0];
  check("order matches the bill", o.total === total && o.status === "placed" && o.via === "whatsapp" && o.payment === "UPI on delivery" && o.paid === false && /Ramalayam/.test(o.address), o);
  const me = await api("/api/me");
  check("name and address saved to the account", JSON.stringify(me).includes("Lakshmi") && JSON.stringify(me).includes("Ramalayam"), me);

  r = await type("where is my order");
  check("status on request, with a cancel button", r.text.includes(o.id) && pick(r, "cancel:"), r);
  r = await tap(pick(r, "cancel:"));
  ({ orders } = await api("/api/orders"));
  check("customer can cancel", /is cancelled/.test(r.text) && orders[0].status === "cancelled", r);

  // ---- Second order ----
  r = await type("sugar 1 kg");
  check("saved address used straight away", /Ramalayam/.test(r.text) && pick(r, "cash:"), r);
  r = await type("CASH");
  check("typing CASH orders too", /is placed/.test(r.text), r);
  r = await type("same as last time");
  check("same as last time", /Sugar 1 kg × 1/.test(r.text) && pick(r, "cash:"), r);
  await type("clear");
  ({ orders } = await api("/api/orders"));
  const open = orders.find((x) => x.status === "placed");
  r = await tap({ id: `cancel:${open.id}`, title: "x" }, { from: `91${newPhone()}` });
  const still = (await api("/api/orders")).orders.find((x) => x.id === open.id);
  check("a stranger can't cancel someone else's order", !/is cancelled/.test(r.text) && still.status === "placed", r);

  // ---- Three quick messages ----
  await Promise.all([type("onion 1 kg"), type("potato 1 kg"), type("sugar 1 kg")]);
  r = await type("bill");
  check("quick messages are all kept", /Onion/.test(r.text) && /Potato/.test(r.text) && /Sugar/.test(r.text), r);
}

// ---- Telugu, with a shared location ----
phone = newPhone();
r = await type("నమస్తే");
check("Telugu greeting gets Telugu", /స్వాగతం/.test(r.text), r);
r = await type("ఒక కిలో ఉల్లిపాయ, రెండు లీటర్ల పాలు");
check("Telugu list is read", /× 1 = ₹/.test(r.text) && /పిన్‌కోడ్/.test(r.text) && r.text.split("•").length === 3, r);
r = await deliver({ type: "location", location: { latitude: 17.385, longitude: 78.486 } });
check("far location refused", /డెలివరీ లేదు/.test(r.text), r);
r = await deliver({ type: "location", location: { latitude: 16.4352, longitude: 80.7686 } });
check("location gives the area", /Kankipadu/.test(r.text), r);
r = await type("5-6 మెయిన్ రోడ్, గుడి దగ్గర");
check("bill in Telugu with map link and distance fee", /maps\.google\.com/.test(r.text) && /521151/.test(r.text) && /దూర ప్రాంత ఛార్జీ: ₹15/.test(r.text), r);
if (!closed) {
  r = await tap(pick(r, "cash:"));
  check("Telugu order placed", /నమోదైంది/.test(r.text), r);
}

// ---- Odd messages ----
phone = newPhone();
r = await deliver({ type: "audio", audio: { id: "1" } });
check("voice note gets a polite reply", /typed messages/.test(r.text), r);
r = await type("do you sell helicopters");
check("no match is explained", /couldn't find/.test(r.text), r);
await deliver({ type: "reaction", reaction: { emoji: "👍" } });
check("reactions ignored", !sent.length);
r = await type("hi", { from: "14155550123" });
check("foreign number told politely", /Indian mobile/.test(r.text), r);

// ---- WhatsApp username: the phone number is hidden ----
const id = `IN.${Date.now()}`;
r = await type("onion 1 kg", { from: id });
check("hidden number: asks to share it", r.type === "request_contact_info" && r.to === id, r);
r = await deliver({ type: "contacts", contacts: [{ origin: "other", phones: [{ wa_id: "919876543210" }] }] }, { from: id });
check("someone else's contact card isn't accepted", r.type === "request_contact_info", r);
r = await deliver({ type: "contacts", contacts: [{ origin: "contact_request", phones: [{ wa_id: `91${newPhone()}` }] }] }, { from: id });
check("own shared number is accepted", /shopping list/.test(r.text) && r.to === id, r);

// ---- A branch with its own price, for people in its area ----
const as = (token) => async (method, path, body) =>
  (await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) })).json();
const admin = as((await as()("POST", "/api/admin/login", { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" })).token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });
const made = await admin("POST", "/api/admin/stores", { name: "Kankipadu Store", areaIds: ["kankipadu"], owner: { name: "Owner", phone: "7" + newPhone().slice(1) } });
const first = (await as()("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).token;
const owner = as((await as(first)("POST", "/api/owner/password", { current: made.password, next: "whatsapp-1" })).token);
const sugar = (await owner("GET", "/api/owner/products?q=sugar&limit=200")).items;
for (const x of sugar) await owner("PATCH", `/api/owner/products/${x.id}`, { price: 33, stock: 9 });
phone = newPhone();
await type("sugar 1 kg");
await deliver({ type: "location", location: { latitude: 16.4352, longitude: 80.7686 } });
r = await type("5-6 Main Road, near temple");
check("the bill has the branch's price", /Sugar.*× 1 = ₹33/.test(r.text), r);
r = await tap(pick(r, "cash:"));
check("and the order goes through", /₹/.test(r.text) && (await owner("GET", "/api/owner/orders")).orders?.[0]?.lines[0].price === 33, r);

console.log(`\nAll ${passed} checks passed against ${BASE}`);
process.exit(0);
