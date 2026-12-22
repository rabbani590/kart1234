// End-to-end check of ratings, receipts, coupons and the admin's customer page. Start the app
// first (demo logins, sample data on), then: npm run test:reviews [http://localhost:3000]
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;

function session() {
  let token = "";
  const send = (method, path, body) =>
    fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const call = async (method, path, body) => {
    const res = await send(method, path, body);
    const data = await res.json().catch(() => null);
    return { status: res.status, data, code: data?.error?.code };
  };
  call.use = (t) => (token = t);
  call.file = async (path) => {
    const res = await send("GET", path);
    return { status: res.status, type: res.headers.get("content-type"), bytes: Buffer.from(await res.arrayBuffer()) };
  };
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

const admin = session();
const owner = session();
const anon = session();
const rider = session();
let r = await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
admin.use(r.data.token);
owner.use((await owner("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
for (const id of [1, 2, 11]) await admin("PUT", `/api/admin/products/${id}/stock`, { qty: 200 });

async function customer(name) {
  const s = session();
  s.phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const otp = (await s("POST", "/api/auth/send-otp", { phone: s.phone })).data;
  const { data } = await s("POST", "/api/auth/verify-otp", { phone: s.phone, otp: otp.demoOtp, otpToken: otp.otpToken });
  s.use(data.token);
  s.id = data.user.id;
  await s("PATCH", "/api/me", { name });
  return s;
}
const place = (s, items, over = {}) => s("POST", "/api/orders", { items, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod" }, ...over });
const status = (id, to) => admin("POST", `/api/admin/orders/${id}/status`, { status: to });
const rate = (s, id, body) => s("PUT", `/api/orders/${id}/review`, body);

const lakshmi = await customer("Lakshmi Devi");
const ravi = await customer("Ravi");

// ---------- An order brought by a rider ----------
const pin = "4821";
const riderId = (await admin("POST", "/api/admin/riders", { name: "Test Rider", phone: "9000011111", pin })).data.rider.id;
rider.use((await rider("POST", "/api/rider/login", { riderId, pin })).data.token);
await rider("PATCH", "/api/rider/me", { online: true });
const o1 = (await place(lakshmi, { 1: 2, 11: 1 }, { tip: 10 })).data.order;
check("not rateable before delivery", (await lakshmi("GET", `/api/orders/${o1.id}/review`)).code === "not_delivered" && (await rate(lakshmi, o1.id, { store: { stars: 5 } })).code === "not_delivered");
check("no receipt before delivery", (await lakshmi("GET", `/api/orders/${o1.id}/receipt`)).code === "not_ready");
await status(o1.id, "accepted");
await rider("POST", `/api/rider/orders/${o1.id}/accept`, {});
await status(o1.id, "packed");
for (const [step, body] of [["at-store"], ["pickup"], ["arrived"], ["deliver", { code: o1.deliveryCode, collected: "cash" }]]) r = await rider("POST", `/api/rider/orders/${o1.id}/${step}`, body ?? {});
check("rider delivers", r.data.order?.stage === "delivered", r);

// ---------- Ratings ----------
r = await lakshmi("GET", `/api/orders/${o1.id}`);
check("the order says it can be rated", r.data.order.review === "open", r.data);
r = await lakshmi("GET", `/api/orders/${o1.id}/review`);
check("items, shop and rider can be rated", r.data.review.products.length === 2 && r.data.review.store.name === "Pakkinti Basket" && r.data.review.rider.name && !r.data.review.rated, r.data);
check("only by the one who ordered", (await ravi("GET", `/api/orders/${o1.id}/review`)).status === 404 && (await anon("GET", `/api/orders/${o1.id}/review`)).status === 401);
for (const [name, body] of [
  ["six stars", { store: { stars: 6 } }],
  ["half a star", { store: { stars: 2.5 } }],
  ["nothing", {}],
  ["an item that wasn't ordered", { products: [{ productId: 2, stars: 5 }] }],
  ["a long comment", { store: { stars: 5, text: "x".repeat(501) } }],
])
  check(`${name} refused`, (await rate(lakshmi, o1.id, body)).status === 400);
r = await rate(lakshmi, o1.id, { products: [{ productId: 1, stars: 4, text: "Good quality" }], rider: { stars: 5 } });
check("saves the stars given", r.data.review?.rated && r.data.review.products.find((p) => p.productId === 1).stars === 4 && r.data.review.rider.stars === 5 && r.data.review.store.stars === null, r);
r = await lakshmi("GET", "/api/orders");
check("the order list says it is rated", r.data.orders.find((o) => o.id === o1.id).review === "done", r.data);
r = await anon("GET", "/api/products/1/reviews");
check("everyone sees the comment with the first name only", r.data.rating === 4 && r.data.ratingCount === 1 && r.data.reviews[0].name === "Lakshmi" && r.data.reviews[0].text === "Good quality", r.data);
check("nothing private in it", !JSON.stringify(r.data).includes(o1.id) && !JSON.stringify(r.data).includes(lakshmi.id) && !JSON.stringify(r.data).includes(lakshmi.phone), r.data);
r = await rate(lakshmi, o1.id, { products: [{ productId: 1, stars: 2, text: "Half were spoiled" }] });
r = await anon("GET", "/api/products/1/reviews");
check("a new rating replaces the old one", r.data.ratingCount === 1 && r.data.rating === 2 && r.data.stars["2"] === 1, r.data);

const o2 = (await place(ravi, { 1: 1 })).data.order;
for (const s of ["accepted", "packed", "out", "delivered"]) await status(o2.id, s);
r = await rate(ravi, o2.id, { products: [{ productId: 1, stars: 5 }], store: { stars: 5, text: "Fast" } });
check("an order without a rider has none to rate", r.data.review?.rider === null, r);
check("and refuses one", (await rate(ravi, o2.id, { rider: { stars: 5 } })).status === 400);
await new Promise((ok) => setTimeout(ok, 5500)); // product lists are kept for 5 seconds
r = await anon("GET", "/api/products/1");
check("the product shows the real average", r.data.product.rating === 3.5 && r.data.product.ratingCount === 2, r.data);
r = await anon("GET", "/api/catalog");
check("the website gets it too", r.data.ratings["1"]?.join() === "3.5,2", r.data.ratings);

r = await admin("GET", "/api/admin/reviews?maxStars=3");
const bad = r.data.reviews.find((x) => x.userId === lakshmi.id);
check("admin finds the unhappy ones", bad?.stars === 2 && r.data.reviews.every((x) => x.stars <= 3), r.data);
check("customers can't open the admin's list", (await lakshmi("GET", "/api/admin/reviews")).status === 401 && (await lakshmi("PATCH", `/api/admin/reviews/${bad.id}`, { hidden: true })).status === 401);
await admin("PATCH", `/api/admin/reviews/${bad.id}`, { hidden: true });
r = await anon("GET", "/api/products/1/reviews");
check("a hidden comment is gone but its stars count", !r.data.reviews.length && r.data.ratingCount === 2 && r.data.rating === 3.5, r.data);
await rate(lakshmi, o1.id, { products: [{ productId: 1, stars: 1, text: "Again" }] });
check("rating again doesn't bring it back", !(await anon("GET", "/api/products/1/reviews")).data.reviews.length);
r = await owner("GET", "/api/owner/reviews?kind=store");
check("the owner sees ratings of the store", r.data.reviews.some((x) => x.text === "Fast"), r);

// A branch's list has the same averages, and a dish is rated once whatever sizes were ordered.
const shop = (await admin("POST", "/api/admin/stores", { name: "Test Tiffins", kind: "restaurant", address: "Main Road", phone: "9848000001", areaIds: ["vuyyuru-town"], homeAreaId: "vuyyuru-town", openHour: 0, closeHour: 0, licence: "10012345000123", owner: { name: "Owner", phone: "7" + lakshmi.phone.slice(1) } })).data;
await admin("PATCH", `/api/admin/stores/${shop.store.id}`, { checked: true, active: true });
r = await admin("POST", `/api/admin/stores/${shop.store.id}/items`, { name: "Biryani", section: "Biryani & rice", unit: "1 plate", stock: 50, veg: false, sizes: [{ name: "Half", price: 120 }, { name: "Full", price: 200 }] });
const dish = r.data.product;
check("a dish in two sizes", r.status === 201 && dish.sizes.length === 2, r);
const sizeLine = (n) => dish.id + 1_000_000_000 * dish.sizes[n].id;
r = await place(ravi, { [sizeLine(0)]: 1, [sizeLine(1)]: 1 }, { areaId: "vuyyuru-town" });
check("ordered in both", r.data.order?.lines.length === 2, r);
const o3 = r.data.order;
for (const s of ["accepted", "packed", "out", "delivered"]) await status(o3.id, s);
r = await rate(ravi, o3.id, { products: [{ productId: dish.id, stars: 5, text: "Tasty" }], store: { stars: 4 } });
check("is rated once", r.data.review?.products.length === 1 && r.data.review.products[0].stars === 5 && r.data.review.store.name === "Test Tiffins", r);
await new Promise((ok) => setTimeout(ok, 5500));
r = await anon("GET", `/api/shops/${shop.store.id}?areaId=vuyyuru-town`);
check("the shop and the dish show their stars", r.data.shop.rating === 4 && r.data.shop.ratingCount === 1 && r.data.items[0].rating === 5, r.data);
check("and the shop's comments page works", (await anon("GET", `/api/shops/${shop.store.id}/reviews`)).data.ratingCount === 1);

// ---------- Receipt ----------
let f = await lakshmi.file(`/api/orders/${o1.id}/receipt`);
check("receipt is a PDF", f.status === 200 && f.type === "application/pdf" && f.bytes.subarray(0, 5).toString() === "%PDF-" && f.bytes.length > 5000, { status: f.status, size: f.bytes.length });
f = await lakshmi.file(`/api/orders/${o1.id}/receipt?lang=te`);
check("also in Telugu", f.status === 200 && f.bytes.length > 5000);
check("not for others", (await ravi.file(`/api/orders/${o1.id}/receipt`)).status === 404 && (await anon.file(`/api/orders/${o1.id}/receipt`)).status === 401);
r = await lakshmi("POST", `/api/orders/${o1.id}/receipt?lang=te`);
check("the app gets a link", r.data.url.startsWith(`/api/orders/${o1.id}/receipt?`) && r.data.expiresIn === 600, r);
f = await anon.file(r.data.url);
check("that opens without a login", f.status === 200 && f.type === "application/pdf");
check("only for that order", (await anon.file(r.data.url.replace(o1.id, o2.id))).status === 401);
check("a made-up link is refused", (await anon.file(`/api/orders/${o1.id}/receipt?token=abc.def`)).status === 401);

// ---------- Coupons ----------
const code = "T" + Math.random().toString(36).slice(2, 9).toUpperCase();
const make = (body) => admin("POST", "/api/admin/coupons", { code, kind: "flat", value: 20, minOrder: 50, ...body });
check("only the admin makes coupons", (await lakshmi("POST", "/api/admin/coupons", { code, kind: "flat", value: 20, minOrder: 50 })).status === 401 && (await owner("GET", "/api/admin/coupons")).status === 401);
for (const [name, body] of [
  ["a code with a space", { code: "NEW YEAR" }],
  ["an order smaller than the discount", { minOrder: 10 }],
  ["percent without a limit in rupees", { kind: "percent", value: 10 }],
  ["100% off", { kind: "percent", value: 100, maxDiscount: 50 }],
  ["the last day before the first", { from: "2030-02-02", until: "2030-01-01" }],
])
  check(`${name} refused`, (await make(body)).code === "bad_field");
r = await make({ code: code.toLowerCase(), maxUses: 1 });
check("admin makes a coupon", r.status === 201 && r.data.coupon.code === code && r.data.coupon.title === "₹20 off" && r.data.coupon.state === "on", r);
check("the same code twice refused", (await make({})).code === "exists");
const listed = async (s) => (await s("GET", "/api/coupons")).data.coupons.find((c) => c.code === code);
check("customers see it, without the store's numbers", (await listed(anon)) && !("maxUses" in (await listed(anon))) && !("uses" in (await listed(anon))));
const quote = (s, items = { 1: 5, 11: 2 }) => s("POST", "/api/cart/quote", { items, coupon: code });
r = await quote(ravi);
check("it comes off the bill", r.data.discount === 20, r);
r = await place(ravi, { 1: 5, 11: 2 }, { coupon: code });
check("and off the order", r.status === 201 && r.data.order.discount === 20 && r.data.order.coupon === code, r);
r = (await admin("GET", "/api/admin/coupons")).data.coupons.find((c) => c.code === code);
check("admin sees the use and what it gave away", r.uses === 1 && r.given === 20 && r.state === "used-up", r);
check("used up: gone for others", !(await listed(lakshmi)) && (await quote(lakshmi)).code === "coupon_not_valid");
const edit = (body) => admin("PATCH", `/api/admin/coupons/${code}`, body);
await edit({ maxUses: null, firstOrder: true });
check("first order only: not for an old customer", (await quote(lakshmi)).code === "coupon_not_valid" && !(await listed(lakshmi)));
check("but for a new one", (await quote(await customer("New"))).data.discount === 20);
await edit({ firstOrder: false, from: "2099-01-01" });
check("before its first day it doesn't work", (await quote(lakshmi)).code === "coupon_not_valid");
await edit({ from: null, until: "2020-01-01" });
check("nor after its last day", (await quote(lakshmi)).code === "coupon_not_valid");
await edit({ until: null, active: false });
check("nor while it is off", (await quote(lakshmi)).code === "coupon_not_valid");
await edit({ active: true });
check("back on it works", (await quote(lakshmi)).data.discount === 20);
r = await admin("GET", `/api/admin/changes?q=${code}`);
check("the change log has it", r.data.changes.length >= 5 && r.data.changes.every((c) => c.kind === "promotion"), r);
check("deleted: the code is unknown", (await admin("DELETE", `/api/admin/coupons/${code}`)).status === 200 && (await quote(lakshmi)).code === "bad_coupon");

// ---------- Customers ----------
r = await admin("GET", `/api/admin/customers?q=${lakshmi.phone}`);
check("admin finds a customer", r.data.customers.length === 1 && r.data.customers[0].orders === 1 && r.data.customers[0].blocked === false, r.data);
const page = `/api/admin/customers/${lakshmi.id}`;
r = await admin("GET", page);
check("with orders and ratings", r.data.orders[0].id === o1.id && r.data.reviews.length === 2 && r.data.stats.orders === 1, r.data);
check("not for customers or owners", (await lakshmi("GET", page)).status === 401 && (await owner("PATCH", page, { blocked: true, reason: "x" })).status === 401);
check("blocking needs a reason", (await admin("PATCH", page, { blocked: true })).status === 400);
r = await admin("PATCH", page, { blocked: true, reason: "Refused 3 deliveries", note: "Call first" });
check("admin blocks a customer", r.data.blocked?.reason === "Refused 3 deliveries" && r.data.note.text === "Call first", r.data);
r = await place(lakshmi, { 1: 1 });
check("who can't order", r.status === 403 && r.code === "account_blocked" && !JSON.stringify(r.data).includes("deliveries"), r);
check("but still sees old orders", (await lakshmi("GET", `/api/orders/${o1.id}`)).status === 200);
await admin("PATCH", page, { blocked: false });
check("and can order again when unblocked", (await place(lakshmi, { 1: 1 })).status === 201);

console.log(`\nAll ${passed} checks passed.`);
