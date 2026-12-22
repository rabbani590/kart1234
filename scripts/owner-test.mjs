// End-to-end check of the store owner app API. Start the app first, then:
//   npm run test:owner [http://localhost:3000]
// Uses the demo logins, so run it on a computer without ADMIN_* and OWNER_* set.
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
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

const owner = session();
const admin = session();
const packer = session();
const shopper = session();
const anon = session();

// ---------- Login ----------
let r = await anon("GET", "/api/owner/home");
check("owner API needs a login (401)", r.status === 401, r);
r = await owner("POST", "/api/owner/login", { phone: "9000000001", password: "nope" });
check("wrong password refused", r.status === 401, r);
r = await owner("POST", "/api/owner/login", { phone: "+91 90000 00001", password: "owner1234" });
check("owner logs in with phone and password", r.status === 200 && r.data.token, r);
owner.use(r.data.token);
r = await owner("GET", "/api/owner/me");
check("owner session", r.data.owner?.name, r);

admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
packer.use((await packer("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })).data.token);
for (const [who, call] of [["admin", admin], ["packer", packer]]) check(`${who} login doesn't open the owner API (401)`, (await call("GET", "/api/owner/home")).status === 401);
check("owner login doesn't open the admin API (401)", (await owner("GET", "/api/admin/customers")).status === 401);
check("owner login is not a customer login", (await owner("GET", "/api/me")).status === 401);

const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
check("customer login doesn't open the owner API (401)", (await shopper("GET", "/api/owner/home")).status === 401);

// ---------- Store settings ----------
await admin("PATCH", "/api/admin/settings", { lateFee: 0, autoSurge: false });
r = await owner("PATCH", "/api/owner/settings", { openHour: 0, closeHour: 0, forceClosed: false, surgeOn: false });
check("owner opens the store all day", r.data.store?.open === true, r);
r = await owner("PATCH", "/api/owner/settings", { surgeFee: 90 });
check("owner can't change fee amounts (403)", r.status === 403 && r.data.error.code === "admin_only", r);
r = await owner("PATCH", "/api/owner/settings", { zones: { kankipadu: { fee: 90 } } });
check("owner can't change an area's fee (403)", r.status === 403, r);
r = await owner("PATCH", "/api/owner/settings", { zones: { kankipadu: { paused: true } } });
check("owner pauses an area, its fee stays", r.data.settings?.zones.kankipadu.paused && r.data.settings.zones.kankipadu.fee === 15, r);
await owner("PATCH", "/api/owner/settings", { zones: { kankipadu: { paused: false } } });

// ---------- Products and stock ----------
r = await owner("POST", "/api/owner/products", { name: "Owner Test Rice", brand: "Pakkinti Fresh", category: "fruits-vegetables", subcategory: "Fresh Fruits", unit: "1 kg", price: 150, mrp: 200, stock: 2 });
check("owner adds a product", r.status === 201 && r.data.product.stock === 2, r);
const id = r.data.product.id;
r = await owner("PATCH", `/api/owner/products/${id}`, { price: 140 });
check("owner changes the price", r.data.product?.price === 140, r);
check("owner can't move it to another category (403)", (await owner("PATCH", `/api/owner/products/${id}`, { category: "dairy" })).status === 403);
r = await owner("POST", "/api/owner/stock", { items: [{ productId: id, add: 10 }] });
check("new units are added on top", r.data.stock?.[0].stock === 12, r);
await Promise.all(Array.from({ length: 8 }, () => owner("POST", "/api/owner/stock", { items: [{ productId: id, add: 1 }] })));
r = await owner("GET", "/api/owner/products?q=Owner Test Rice&limit=200");
check("eight adds at once all count", r.data.items.find((p) => p.id === id)?.stock === 20, r);
r = await owner("POST", "/api/owner/stock", { items: [{ productId: id, qty: 20, add: 1 }] });
check("qty and add together refused", r.status === 400, r);

// ---------- Orders ----------
r = await owner("POST", "/api/owner/devices", { token: `owner-phone-${phone}`, platform: "android", lang: "te" });
check("owner's phone added for order alerts", r.status === 201, r);
const before = (await owner("GET", "/api/owner/sales?days=1")).data;
const order = async (qty, kind) =>
  (await shopper("POST", "/api/orders", { items: { [id]: qty }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind } })).data.order;
const o1 = await order(3, "upi");
check("customer orders", o1?.total > 0, o1);
r = await owner("GET", "/api/owner/home");
check("home shows the new order", r.data.waiting.newOrders >= 1 && r.data.openOrders.latest.some((o) => o.id === o1.id), r);
r = await owner("GET", `/api/owner/orders/${o1.id}`);
check("order shows the customer's phone", r.data.customer?.phone === phone, r);
for (const status of ["accepted", "picking", "packed", "out", "delivered"]) {
  r = await owner("POST", `/api/owner/orders/${o1.id}/status`, { status });
  check(`owner marks it ${status}`, r.data.order?.storeStatus === status, r);
}
const o2 = await order(1, "card");
check("cancelling needs a reason", (await owner("POST", `/api/owner/orders/${o2.id}/cancel`, {})).status === 400);
r = await owner("POST", `/api/owner/orders/${o2.id}/cancel`, { reason: "Sold out" });
check("owner cancels, customer is refunded", r.data.order?.cancel.refund === o2.total, r);

// ---------- Refund requests ----------
r = await shopper("POST", `/api/orders/${o1.id}/issues`, { productId: id, qty: 2, kind: "damaged" });
check("a refund waits for the store", r.data.issue?.status === "review", r);
const issue = r.data.issue;
r = await owner("GET", "/api/owner/refunds");
check("owner sees the refund request", r.data.requests?.some((x) => x.issue.id === issue.id), r);
const wallet = (await shopper("GET", "/api/me/wallet")).data.balance;
const path = `/api/owner/orders/${o1.id}/issues/${issue.id}`;
check("can't refund more than was asked", (await owner("POST", path, { action: "approve", amount: issue.refund + 1 })).status === 400);
const both = await Promise.all([owner("POST", path, { action: "approve" }), owner("POST", path, { action: "approve" })]);
check("approving twice pays once", both.map((x) => x.status).sort().join() === "200,409", both);
r = await shopper("GET", "/api/me/wallet");
check("refund is in the customer's wallet", r.data.balance === wallet + issue.refund, r);
const o3 = await order(2, "upi");
await owner("POST", `/api/owner/orders/${o3.id}/status`, { status: "delivered" });
r = await shopper("POST", `/api/orders/${o3.id}/issues`, { productId: id, qty: 2, kind: "wrong" });
r = await owner("POST", `/api/owner/orders/${o3.id}/issues/${r.data.issue.id}`, { action: "decline" });
check("owner declines a request", r.data.order?.issues[0].status === "declined" && r.data.order.issues[0].refund === 0, r);

// ---------- Sales ----------
r = await owner("GET", "/api/owner/sales?days=1");
check("sales go up by the two delivered orders", r.data.sales - before.sales === o1.total + o3.total && r.data.refunds - before.refunds === issue.refund, r);
r = await owner("GET", "/api/owner/sales?days=7");
check("seven days of sales", r.data.byDay?.length === 7 && r.data.byDay.reduce((n, d) => n + d.sales, 0) === r.data.sales, r);
check("days is limited", (await owner("GET", "/api/owner/sales?days=9999")).status === 400);

// ---------- Khata ----------
await shopper("POST", "/api/me/khata", { name: "Test Customer" });
r = await owner("GET", "/api/owner/khata");
const k = r.data.khatas?.find((x) => x.phone === phone);
check("owner sees the khata request", k?.status === "pending", r);
r = await owner("PATCH", `/api/owner/khata/${k.userId}`, { action: "approve", limit: 1000 });
check("owner approves it with a limit", r.data.khata?.status === "approved" && r.data.khata.limit === 1000, r);
const o4 = await order(1, "khata");
r = await owner("POST", `/api/owner/khata/${k.userId}/payments`, { amount: o4.total });
check("owner records cash for the khata", r.status === 201 && r.data.khata.due === 0, r);

// ---------- Customers ----------
r = await owner("GET", `/api/owner/customers?q=${phone}`);
const c = r.data.customers?.[0];
check("owner finds the customer by phone", r.data.total === 1 && c.phone === phone && c.orders === 3 && c.spent === o1.total + o3.total + o4.total, r);
check("three orders make a regular", c.groups.includes("regular") && r.data.counts.regular >= 1, r);
r = await owner("GET", "/api/owner/customers?group=khata&limit=200");
check("nothing due, so not in the khata group", !r.data.customers.some((x) => x.id === c.id), r);
check("unknown group refused", (await owner("GET", "/api/owner/customers?group=vip")).status === 400);
r = await owner("PATCH", `/api/owner/customers/${c.id}`, { note: "Call after 6 PM" });
check("owner saves a note", r.data.note?.text === "Call after 6 PM", r);
r = await owner("GET", `/api/owner/customers/${c.id}`);
check("customer page: note, totals, favourites, khata", r.data.note.text && r.data.stats.cancelled === 1 && r.data.buysMost[0].productId === id && r.data.khata.due === 0 && r.data.orders.length === 4, r);
check("the customer never sees the note", !JSON.stringify((await shopper("GET", "/api/me")).data).includes("after 6"));
r = await owner("PATCH", `/api/owner/customers/${c.id}`, { note: "" });
check("a blank note is removed", r.data.note === null, r);
check("customers need the owner login", (await shopper("GET", `/api/owner/customers/${c.id}`)).status === 401);

// ---------- Riders ----------
const rider = (await admin("POST", "/api/admin/riders", { name: "Owner Test Rider", phone: "9000033333", pin: "2468" })).data.rider;
const o5 = await order(1, "cod");
r = await owner("PUT", `/api/owner/orders/${o5.id}/rider`, { riderId: rider.id });
check("owner gives an order to a rider", r.data.order?.dispatch.riderId === rider.id, r);
const riding = session();
riding.use((await riding("POST", "/api/rider/login", { riderId: rider.id, pin: "2468" })).data.token);
await owner("POST", `/api/owner/orders/${o5.id}/status`, { status: "packed" });
await riding("POST", `/api/rider/orders/${o5.id}/pickup`);
await riding("POST", `/api/rider/orders/${o5.id}/deliver`, { code: o5.deliveryCode, collected: "cash" });
const riderNow = async () => (await owner("GET", "/api/owner/riders")).data.riders.find((x) => x.id === rider.id);
r = await riderNow();
check("owner sees the rider's trips, pay and cash", r.today.deliveries === 1 && r.today.pay >= 25 && r.cashInHand === o5.total, r);
await owner("POST", `/api/owner/riders/${rider.id}/deposits`, { amount: o5.total });
check("owner takes the rider's cash", (await riderNow()).cashInHand === 0);
await admin("PATCH", `/api/admin/riders/${rider.id}`, { active: false });

// ---------- Closing up ----------
r = await owner("PATCH", "/api/owner/settings", { forceClosed: true });
check("owner closes the store", r.data.store?.open === false && r.data.store.closedBy === "admin", r);
r = await shopper("POST", "/api/orders", { items: { [id]: 1 }, address: "Home · Vuyyuru", pincode: "521165", payment: { kind: "cod" } });
check("no orders while closed", r.data.error?.code === "store_closed", r);
await admin("DELETE", `/api/admin/products/${id}`);
await admin("PATCH", "/api/admin/settings", { openHour: 6, closeHour: 1, forceClosed: false, lateFee: 15, autoSurge: true });
r = await owner("POST", "/api/owner/logout", { deviceToken: `owner-phone-${phone}` });
check("owner logs out", r.status === 200);

// ---------- Guessing the password (5 wrong tries per phone and address, then locked) ----------
for (let i = 0; i < 6; i++) r = await anon("POST", "/api/owner/login", { phone: "9000000001", password: `guess${i}` });
check("password guessing is stopped (429)", r.status === 429, r);

console.log(`\nAll ${passed} store owner checks passed against ${BASE}`);
