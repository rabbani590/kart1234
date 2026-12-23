// End-to-end check of the money between Pakkinti Basket, the local shops and the riders.
// Start the app first, then: npm run test:money [http://localhost:3000]
// Uses the demo logins, so run it on a computer without ADMIN_PASSWORD set.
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
    const data = await res.json().catch(() => null);
    return { status: res.status, data, code: data?.error?.code };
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
const randomPhone = (first) => first + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

const [admin, main, cook, other, shopper, rider] = Array.from({ length: 6 }, session);
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
main.use((await main("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);

// ---------- Two shops, a rider and a customer ----------
async function makeShop(name, who, price) {
  const made = (await admin("POST", "/api/admin/stores", { name, kind: "restaurant", phone: "9848000001", address: "Main Road, Vuyyuru", licence: "10012345000123", checked: true, areaIds: ["vuyyuru-town"], homeAreaId: "vuyyuru-town", openHour: 0, closeHour: 0, owner: { name: "Owner", phone: randomPhone("7") } })).data;
  who.use((await who("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).data.token);
  who.use((await who("POST", "/api/owner/password", { current: made.password, next: "money-123" })).data.token);
  await admin("PATCH", `/api/admin/stores/${made.store.id}`, { checked: true });
  const dish = (await who("POST", "/api/owner/products", { name: "Meals", section: "Meals", unit: "1 plate", price, veg: true, available: true })).data.product;
  return { id: made.store.id, dish };
}
const shop = await makeShop("Money Test Hotel", cook, 90);
const shop2 = await makeShop("Second Hotel", other, 50);
const rd = (await admin("POST", "/api/admin/riders", { name: "Money Rider", phone: randomPhone("6"), pin: "4321" })).data.rider;
rider.use((await rider("POST", "/api/rider/login", { riderId: rd.id, pin: "4321" })).data.token);
await rider("PATCH", "/api/rider/me", { online: true });
const phone = randomPhone("8");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);

const money = async (who = cook) => (await who("GET", "/api/owner/money")).data;
const base = `/api/admin/money/shops/${shop.id}`;
const month0 = (await admin("GET", "/api/admin/money")).data.month.local;
async function order(qty, over = {}) {
  const r = await shopper("POST", "/api/orders", { items: { [shop.dish.id]: qty }, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", areaId: "vuyyuru-town", payment: { kind: "cod" }, ...over });
  check(`order of ${qty} placed`, r.status === 201, r);
  return r.data.order;
}
const status = (o, s, who = cook) => who("POST", `${who === admin ? "/api/admin" : "/api/owner"}/orders/${o.id}/status`, { status: s });

let r = await money();
check("a new shop is owed nothing", r.due === 0 && r.orders === 0 && r.payTo === null, r);

// ---------- 1. Our rider delivers and takes the cash ----------
const o1 = await order(2, { tip: 10 }); // items 180
await status(o1, "accepted");
check("not counted before it is delivered", (await money()).earned === 0);
const accepted = await rider("POST", `/api/rider/orders/${o1.id}/accept`);
const tripPay = (accepted.data.order ?? accepted.data).payout;
await status(o1, "packed");
await rider("POST", `/api/rider/orders/${o1.id}/pickup`);
r = await rider("POST", `/api/rider/orders/${o1.id}/deliver`, { code: o1.deliveryCode, collected: "cash" });
check("rider delivers and takes the cash", r.status === 200, r);
r = await money();
check("the shop earns its items, not the fees or tip", r.earned === 180 && r.held === 0 && r.due === 180 && r.recent[0].share === 180, r);
r = (await admin("GET", "/api/admin/money")).data;
check("the admin sees both to pay, and the cash the rider has", r.shops.find((s) => s.id === shop.id).due === 180 && r.riders.find((x) => x.id === rd.id).due === tripPay + 10 && r.riders.find((x) => x.id === rd.id).cashInHand === o1.total, r);
const m1 = r.month.local;
check("the month splits the bill with nothing left over", m1.customers - month0.customers === o1.total && m1.shops - month0.shops === 180 && m1.riders - month0.riders === tripPay + 10 && m1.you - month0.you === o1.total - 180 - tripPay - 10, { m1, month0, o1 });

// ---------- 2. The shop brings it itself ----------
const o2 = await order(1); // items 90
await status(o2, "accepted");
await status(o2, "delivered");
r = await money();
check("shop delivers itself: it keeps all but the platform fee", r.earned === 180 + o2.total - 4 && r.held === o2.total && r.due === 176, r);

// ---------- 3. The admin marks one delivered: the cash is ours ----------
const o3 = await order(1);
await status(o3, "accepted");
await status(o3, "delivered", admin);
r = await money();
check("marked delivered by the admin: the shop gets its items", r.recent.find((x) => x.id === o3.id).share === 90 && r.due === 266, r);

// ---------- 4. A refund the shop approves ----------
r = await shopper("POST", `/api/orders/${o3.id}/issues`, { productId: shop.dish.id, qty: 1, kind: "damaged" });
check("problem reported", r.status < 300, r);
check("nothing comes off while it waits", (await money()).due === 266);
r = await cook("POST", `/api/owner/orders/${o3.id}/issues/${r.data.issue.id}`, { action: "approve", amount: 40 });
check("refund approved", r.status === 200, r);
check("an approved refund comes off the shop's part", (await money()).due === 226);

// ---------- Paying the shop ----------
const pay = (body) => admin("POST", `${base}/payments`, { amount: 100, direction: "to_shop", method: "upi", ...body });
check("more than owed refused", (await pay({ amount: 227 })).code === "too_much");
check("wrong direction refused", (await pay({ direction: "from_shop" })).code === "too_much");
check("unknown direction refused", (await pay({ direction: "x" })).code === "bad_field");
check("the shop can't record payments", (await cook("POST", `${base}/payments`, { amount: 1, direction: "to_shop", method: "upi" })).status === 401);
const twice = await Promise.all([pay({ amount: 200, note: "Ref 42" }), pay({ amount: 200 })]);
check("pressing twice records one payment", twice.map((x) => x.status).sort().join() === "201,409", twice);
r = await money();
check("the shop sees it, without who recorded it", r.due === 26 && r.paid === 200 && r.payments.length === 1 && !("by" in r.payments[0]), r);
r = await admin("DELETE", `${base}/payments/${r.payments[0].id}`);
check("a mistake is cancelled but kept for the admin", r.data.due === 226 && r.data.payments[0].cancelled?.at > 0, r);
check("the shop no longer sees it", (await money()).payments.length === 0);
check("can't cancel it twice", (await admin("DELETE", `${base}/payments/${r.data.payments[0].id}`)).status === 404);

// ---------- A refund after paying: the shop owes ----------
await pay({ amount: 226 });
const q = await shopper("POST", `/api/orders/${o1.id}/issues`, { productId: shop.dish.id, qty: 1, kind: "wrong" });
await admin("POST", `/api/admin/orders/${o1.id}/issues/${q.data.issue.id}`, { action: "approve" });
r = await money();
check("refund after paying: the shop owes it", r.due === -90, r);
check("nothing more can be paid to it", (await pay({ amount: 1 })).code === "too_much");
r = await pay({ amount: 90, direction: "from_shop", method: "cash" });
check("money from the shop is recorded", r.status === 201 && r.data.due === 0 && r.data.paid === 136, r);

// ---------- Where to pay ----------
check("a wrong UPI ID is refused", (await cook("PUT", "/api/owner/money/payout", { upi: "hello" })).code === "bad_upi");
check("half a bank account is refused", (await cook("PUT", "/api/owner/money/payout", { account: "123456789" })).code === "bad_account");
r = await cook("PUT", "/api/owner/money/payout", { upi: "hotel@ybl" });
check("the shop saves its UPI ID", r.data.payTo?.upi === "hotel@ybl", r);
check("the admin sees it", (await admin("GET", base)).data.payTo.upi === "hotel@ybl");
r = (await admin("GET", "/api/admin/changes?limit=5")).data.changes.find((x) => x.storeId === shop.id);
check("the change is in the log, without the number", r && !JSON.stringify(r).includes("hotel@ybl"), r);

// ---------- Who may see what ----------
check("another shop sees only its own", (await money(other)).orders === 0);
check("our own store has no such page", (await main("GET", "/api/owner/money")).status === 404);
check("a shop's owner can't open the admin's", (await cook("GET", "/api/admin/money")).status === 401);
check("nor a customer", (await shopper("GET", base)).status === 401);
check("a bad month is refused", (await admin("GET", "/api/admin/money?month=2026-13")).code === "bad_field");
check("a month with no orders is all zeros", (await admin("GET", "/api/admin/money?month=2020-01")).data.month.local.customers === 0);


// ---------- The customer collects it and pays at the counter ----------
const old = (await admin("GET", "/api/admin/settings")).data.settings?.pickup;
await admin("PATCH", "/api/admin/settings", { pickup: true });
const o4 = (await shopper("POST", "/api/orders", { items: { [shop.dish.id]: 1 }, areaId: "vuyyuru-town", pickup: true, payment: { kind: "cod" } })).data.order;
check("the bill has only the items and the fee", o4?.total === 94, o4);
await status(o4, "accepted");
await status(o4, "packed");
await status(o4, "out");
r = await money();
check("the shop has the money, so it owes the platform fee", r.recent[0].share === 90 && r.recent[0].held === 94 && r.due === -4, r);
if (old === false) await admin("PATCH", "/api/admin/settings", { pickup: false });

for (const id of [shop.id, shop2.id]) await admin("PATCH", `/api/admin/stores/${id}`, { active: false });
check("a shop that is turned off is still listed with its money", (await admin("GET", "/api/admin/money")).data.shops.some((s) => s.id === shop.id));
await admin("PATCH", `/api/admin/riders/${rd.id}`, { active: false });
console.log(`\nAll ${passed} checks passed.`);
