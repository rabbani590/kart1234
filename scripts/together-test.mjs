// End-to-end check of ordering with neighbours: joining, the store waiting, closing, the split
// delivery charge, money back, cancelling, and one rider trip with one trip's pay.
// Start the app first, then: npm run test:together [http://localhost:3000]
// Uses the demo logins and demo payments, so run it on a computer without ADMIN_PASSWORD or Cashfree keys.
// To check closing by time too, start the app with a clock that can be moved and pass its file:
//   NODE_OPTIONS="--import ./scripts/test-clock.mjs" TEST_CLOCK=/tmp/clock npm start
//   TEST_CLOCK=/tmp/clock npm run test:together
import { writeFileSync } from "node:fs";

const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
const CLOCK = process.env.TEST_CLOCK;
let passed = 0;

function session() {
  let token = "";
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  call.use = (t) => (token = t);
  return call;
}
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}
const code = (r) => r.data?.error?.code;
const randomPhone = () => "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
async function customer(name) {
  const s = session();
  const phone = randomPhone();
  const { data } = await s("POST", "/api/auth/send-otp", { phone });
  s.use((await s("POST", "/api/auth/verify-otp", { phone, otp: data.demoOtp, otpToken: data.otpToken })).data.token);
  if (name) await s("PATCH", "/api/me", { name });
  return s;
}

const admin = session();
const packer = session();
const rider = session();
const rider2 = session();
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
packer.use((await packer("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })).data.token);
rider.use((await rider("POST", "/api/rider/login", { riderId: "RD01", pin: "1234" })).data.token);
rider2.use((await rider2("POST", "/api/rider/login", { riderId: "RD02", pin: "1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
await rider("PATCH", "/api/rider/me", { online: true });
await rider2("PATCH", "/api/rider/me", { online: true });

// A product cheap enough to stay under free delivery, and enough stock of it.
const { items: products } = (await admin("GET", "/api/products?limit=100")).data;
const item = products.find((p) => p.price >= 50 && p.price < 90);
await admin("PUT", `/api/admin/products/${item.id}/stock`, { qty: 500 });
const cheap = products.find((p) => p.price < 45);
const FEE = 25;
const PLATFORM = 4;
const full = item.price + FEE + PLATFORM;
const at = { address: "Door 4-12, Main Road, Vuyyuru", pincode: "521165", areaId: "vuyyuru-town" };
const pay = (kind) => ({ payment: { kind } });
const join = (who, group, extra = {}) => who("POST", "/api/orders", { items: { [item.id]: 1 }, ...at, ...pay("cod"), together: group, ...extra });
const start = async (who, body = {}) => (await who("POST", "/api/together", { areaId: "vuyyuru-town", ...body })).data.group;
const order = async (who, id) => (await who("GET", `/api/orders/${id}`)).data.order;
const move = (id, status) => packer("POST", `/api/admin/orders/${id}/status`, { status });
const pack = async (id) => { for (const s of ["accepted", "picking", "packed"]) await move(id, s); };
const wallet = async (who) => (await who("GET", "/api/me/wallet")).data;

// ---------- Starting ----------
const sita = await customer("Sita Devi");
const ravi = await customer("Ravi");
const lata = await customer();
let r = await session()("POST", "/api/together", { areaId: "vuyyuru-town" });
check("starting needs a login", r.status === 401);
check("a made-up area or time is refused", (await sita("POST", "/api/together", { areaId: "nowhere" })).status === 400 && (await sita("POST", "/api/together", { areaId: "vuyyuru-town", minutes: 7 })).status === 400);
let g = await start(sita);
check("a shared order is started", /^[A-Z0-9]{8}$/.test(g.code) && g.link.endsWith(`/together?code=${g.code}`) && g.open && g.homes === 0 && g.mine, g);
check("starting again gives the same one", (await start(sita)).code === g.code && (await sita("GET", "/api/together")).data.group.code === g.code);
r = await session()("GET", `/api/together/${g.code}`);
check("anyone with the link sees the first name, not more", r.data.group.startedBy === "Sita" && !JSON.stringify(r.data).includes("Devi") && !r.data.group.mine, r);
check("a wrong code", (await ravi("GET", "/api/together/XXXXXXXX")).status === 404);

// ---------- Joining ----------
r = await join(sita, g.code);
check("the first order pays the normal bill", r.status === 201 && r.data.order.total === full && r.data.order.together.homes === undefined && r.data.order.canCancel, r);
const s1 = r.data.order.id;
check("one order for each home", code(await join(sita, g.code)) === "together_twice");
check("another area is refused", code(await join(ravi, g.code, { address: "Door 1, Kankipadu", pincode: "521151", areaId: "kankipadu" })) === "together_area");
check("too few items", cheap ? code(await join(ravi, g.code, { items: { [cheap.id]: 1 } })) === "together_min" : true);
check("no pickup, no other time", code(await join(ravi, g.code, { pickup: true })) === "together_delivery");
await ravi("POST", "/api/me/wallet/topup", { amount: 1000 });
r = await join(ravi, g.code, pay("kart_wallet"));
check("a neighbour joins and pays from the wallet", r.status === 201 && (await wallet(ravi)).balance === 1000 - full, r);
const r1 = r.data.order.id;
r = await join(lata, g.code, pay("upi"));
const l1 = r.data.order.id;
r = await ravi("GET", `/api/together/${g.code}`);
check("three homes, 9 rupees each now", r.data.group.homes === 3 && r.data.group.deliveryNow === 9 && r.data.group.myOrderId === r1, r);
check("neighbours can't open each other's order", (await ravi("GET", `/api/orders/${s1}`)).status === 404);

// ---------- The store waits ----------
check("the store can't pack it yet", code(await move(s1, "accepted")) === "waits_for_neighbours");
check("nor through the packing screen", code(await packer("PUT", `/api/staff/orders/${s1}/packing`, { lines: {} })) === "waits_for_neighbours");
check("nor give it to a rider", code(await admin("PUT", `/api/admin/orders/${s1}/rider`, { riderId: "RD01" })) === "waits_for_neighbours");
check("riders don't see it", !JSON.stringify((await rider("GET", "/api/rider/orders")).data).includes(s1));
check("only the starter closes it", (await ravi("POST", `/api/together/${g.code}/close`)).status === 403);

// ---------- Closing ----------
r = await sita("POST", `/api/together/${g.code}/close`);
check("the starter closes it", r.data.group.open === false && r.data.group.homes === 3, r);
await Promise.all([sita("POST", `/api/together/${g.code}/close`), sita("POST", `/api/together/${g.code}/close`), sita("GET", "/api/orders")]);
const [os, or, ol] = [await order(sita, s1), await order(ravi, r1), await order(lata, l1)];
check("each pays 9 for delivery", [os, or, ol].every((o) => o.delivery === 9 && o.total === full - 16 && o.together.homes === 3 && o.together.back === 16), [os, or, ol]);
check("the platform fee stays for every order", [os, or, ol].every((o) => o.fees.find((f) => f.key === "platform")?.amount === PLATFORM));
check("the wallet got 16 back, once", (await wallet(ravi)).balance === 1000 - full + 16, await wallet(ravi));
check("so did the one who paid by UPI", (await wallet(lata)).balance === 16);
check("cash: nothing to give back", (await wallet(sita)).balance === 0);
r = await ravi("GET", "/api/me/notifications");
check("they are told", r.data.notifications.some((n) => n.title === "3 homes are sharing the delivery" && n.body.includes("₹16")), r.data);
check("joining is over", code(await join(await customer(), g.code)) === "together_closed");
check("no cancelling now", !os.canCancel && code(await sita("POST", `/api/orders/${s1}/cancel`, {})) === "cannot_cancel");

// ---------- One trip ----------
for (const id of [s1, r1, l1]) await pack(id);
r = await rider("GET", "/api/rider/orders");
const offers = r.data.available.filter((o) => [s1, r1, l1].includes(o.id));
const trip = offers[0]?.together.tripPay;
check("offered as one trip with one trip's pay", offers.length === 3 && offers.reduce((n, o) => n + o.payout, 0) === trip && offers[0].together.homes === 3, offers);
r = await rider("POST", `/api/rider/orders/${r1}/accept`);
check("accepting one takes all", r.status === 200 && (await rider("GET", "/api/rider/orders")).data.active.filter((o) => [s1, r1, l1].includes(o.id)).length === 3, r);
check("nobody else can take one", code(await rider2("POST", `/api/rider/orders/${l1}/accept`)) === "taken");
await rider("POST", `/api/rider/orders/${s1}/pass`);
check("giving one back gives all back", (await rider("GET", "/api/rider/orders")).data.active.every((o) => ![s1, r1, l1].includes(o.id)));
await admin("PUT", `/api/admin/orders/${l1}/rider`, { riderId: "RD02" });
check("the admin gives all three to one rider", (await rider2("GET", "/api/rider/orders")).data.active.filter((o) => [s1, r1, l1].includes(o.id)).length === 3);
const before = (await rider2("GET", "/api/rider/earnings")).data;
const earned = (e) => e.earnings?.today.pay ?? e.today.pay;
async function deliver(who, id, customerOf) {
  await who("POST", `/api/rider/orders/${id}/pickup`);
  const o = await order(customerOf, id);
  return who("POST", `/api/rider/orders/${id}/deliver`, { code: o.deliveryCode, ...(o.paid ? {} : { collected: "cash" }) });
}
r = await deliver(rider2, s1, sita);
check("the cash to take is the smaller bill", r.data.order?.collected?.amount === full - 16, r);
await deliver(rider2, r1, ravi);
r = await admin("POST", `/api/admin/orders/${l1}/cancel`, { reason: "Nobody home" });
if (r.status !== 200) {
  await rider2("POST", `/api/rider/orders/${l1}/pickup`);
  await rider2("POST", `/api/rider/orders/${l1}/fail`, { reason: "Nobody home" });
}
const after = (await rider2("GET", "/api/rider/earnings")).data;
check("two of three delivered: still the pay of one whole trip", earned(after) - earned(before) === trip, { before: earned(before), after: earned(after), trip });

// ---------- Nobody joined, cancelled while open, coupon, free delivery ----------
g = await start(ravi);
r = await join(ravi, g.code);
const alone = r.data.order.id;
r = await join(lata, g.code);
const gone = r.data.order.id;
check("cancelling is free while it is open", (await lata("POST", `/api/orders/${gone}/cancel`, {})).data.order?.status === "cancelled");
await ravi("POST", `/api/together/${g.code}/close`);
let o = await order(ravi, alone);
check("alone: the normal bill, and it can be cancelled", o.delivery === FEE && o.total === full && o.together.homes === 1 && o.canCancel, o);
check("the store can go on", (await move(alone, "accepted")).status === 200);

g = await start(ravi);
const big = Math.ceil(199 / item.price) + 1;
const a = (await join(ravi, g.code, { items: { [item.id]: big } })).data.order;
const b = (await join(lata, g.code)).data.order;
const c = (await join(await customer(), g.code, { coupon: "FREEDEL", ...pay("upi") })).data.order;
await ravi("POST", `/api/together/${g.code}/close`);
check("already free stays free", a.delivery === 0 && (await order(ravi, a.id)).total === a.total);
check("the other home still gets its share", (await order(lata, b.id)).delivery === 9);
check("a free delivery coupon is not paid out", c.discount === FEE && c.total === item.price + PLATFORM && !c.together.back, c);

// ---------- Five homes, also at the same moment ----------
g = await start(sita);
const homes = await Promise.all(Array.from({ length: 7 }, () => customer()));
const placed = await Promise.all(homes.map((h) => join(h, g.code)));
const seen = await Promise.all(placed.map((p, i) => (p.data.order ? order(homes[i], p.data.order.id) : null)));
const sharing = seen.filter((x) => x?.together.homes === 5);
const others = seen.filter((x) => x && x.together.homes !== 5);
check("it closes at five homes, 5 rupees each", sharing.length === 5 && sharing.every((x) => x.delivery === 5), seen.map((x) => x?.together));
check("the ones too late are refused or go on their own", placed.every((p) => p.status === 201 || ["together_full", "together_closed"].includes(code(p))) && others.every((x) => x.together.homes === 1 && x.delivery === FEE), others);

// ---------- By time ----------
if (CLOCK) {
  g = await start(sita, { minutes: 30 });
  const x = (await join(sita, g.code)).data.order;
  const y = (await join(ravi, g.code)).data.order;
  writeFileSync(CLOCK, String(31 * 60_000));
  r = await admin("GET", "/api/admin/orders?limit=50");
  const both = r.data.orders.filter((q) => [x.id, y.id].includes(q.id));
  check("after 30 minutes it closes when the store looks", both.length === 2 && both.every((q) => q.together.homes === 2 && q.delivery === 13), both);
  g = await start(sita, { minutes: 30 });
  const z = (await join(sita, g.code)).data.order;
  writeFileSync(CLOCK, String(62 * 60_000));
  check("or when the store starts on it", (await move(z.id, "accepted")).status === 200 && (await order(sita, z.id)).together.homes === 1);
  writeFileSync(CLOCK, "0");
}

console.log(`\nAll ${passed} checks passed.`);
