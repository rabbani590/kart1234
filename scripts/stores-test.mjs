// End-to-end check of stores made by the admin: owner logins, password reset, and each
// store getting only its own areas' orders, stock and riders. Start the app first, then:
//   npm run test:stores [http://localhost:3000]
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
const randomPhone = (first) => first + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

const admin = session();
const main = session(); // main store's owner (demo login)
const shop = session(); // owner of the new store
const shopper = session();
const rider = session();
const anon = session();

admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
main.use((await main("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });

// ---------- Admin creates a store ----------
let r = await anon("GET", "/api/admin/stores");
check("store list needs the admin (401)", r.status === 401, r);
check("an owner can't list stores (401)", (await main("GET", "/api/admin/stores")).status === 401);
r = await admin("GET", "/api/admin/stores");
check("admin lists stores and delivery areas", Array.isArray(r.data.stores) && r.data.areas.some((a) => a.id === "pamarru"), r);
// A run that stopped halfway may have left its test store on: turn those off.
for (const s of r.data.stores.filter((s) => s.active && s.name.startsWith("Pakkinti Basket Pamarru"))) await admin("PATCH", `/api/admin/stores/${s.id}`, { active: false });
r = await admin("GET", "/api/admin/stores");
check("Pamarru starts with the main store", r.data.areas.find((a) => a.id === "pamarru").storeId === "main", r.data.areas.find((a) => a.id === "pamarru"));

const ownerPhone = randomPhone("7");
r = await admin("POST", "/api/admin/stores", { name: "Pakkinti Basket Pamarru", areaIds: ["nowhere"], owner: { name: "Suresh", phone: ownerPhone } });
check("unknown area refused", r.data.error?.code === "unknown_area", r);
r = await admin("POST", "/api/admin/stores", { name: "Pakkinti Basket Pamarru", owner: { name: "Suresh", phone: "9000000001" } });
check("main owner's phone can't be reused", r.data.error?.code === "phone_taken", r);
r = await admin("POST", "/api/admin/stores", { name: "Pakkinti Basket Pamarru", address: "Main Road, Pamarru", areaIds: ["pamarru", "pedamaddali"], owner: { name: "Suresh", phone: ownerPhone } });
check("admin creates a store with a made-up first password", r.status === 201 && r.data.store.id.startsWith("ST") && r.data.password.length === 8, r);
check("password hash never sent", !JSON.stringify(r.data).includes("passHash"), r);
const store = r.data.store;
let password = r.data.password;
r = await admin("POST", "/api/admin/stores", { name: "Other", areaIds: ["pamarru"], owner: { name: "X", phone: randomPhone("6") } });
check("an area can't belong to two stores", r.data.error?.code === "area_taken", r);
r = await admin("POST", "/api/admin/stores", { name: "Other", owner: { name: "X", phone: ownerPhone } });
check("one owner phone per store", r.data.error?.code === "phone_taken", r);

// ---------- Owner login ----------
r = await shop("POST", "/api/owner/login", { phone: ownerPhone, password: "wrong-pass" });
check("wrong password refused", r.status === 401, r);
r = await shop("POST", "/api/owner/login", { phone: ownerPhone, password });
check("store owner logs in", r.status === 200 && r.data.store?.id === store.id && r.data.owner?.name === "Suresh", r);
check("first password must be changed", r.data.mustChangePassword === true, r);
shop.use(r.data.token);
const firstToken = r.data.token;
r = await shop("GET", "/api/owner/me");
check("me names the store", r.data.store?.name === "Pakkinti Basket Pamarru" && r.data.mustChangePassword === true, r);
r = await main("GET", "/api/owner/me");
check("main owner's me names the main store", r.data.store?.id === "main" && r.data.mustChangePassword === false, r);
r = await shop("GET", "/api/owner/home");
check("first password opens nothing until it is changed", r.status === 403 && r.data.error?.code === "password_change_needed", r);
r = await shop("POST", "/api/owner/password", { current: "nope", next: "newpass1" });
check("password change needs the current one", r.data.error?.code === "bad_password", r);
r = await shop("POST", "/api/owner/password", { current: password, next: "123" });
check("short password refused", r.data.error?.code === "weak_password", r);
r = await shop("POST", "/api/owner/password", { current: password, next: "pamarru-99" });
check("owner picks their own password and gets a new token", r.status === 200 && r.data.token && r.data.mustChangePassword === false, r);
shop.use(r.data.token);
password = "pamarru-99";
check("old token stops working", (await (() => { const s = session(); s.use(firstToken); return s("GET", "/api/owner/home"); })()).status === 401);
check("new token works", (await shop("GET", "/api/owner/home")).status === 200);
r = await main("POST", "/api/owner/password", { current: "owner1234", next: "whatever1" });
check("the demo owner login can't change its password", r.data.error?.code === "demo_login", r);

// ---------- Stock is per store ----------
const products = (await admin("GET", "/api/admin/products?limit=5")).data.items;
const p = products.find((x) => x.stock >= 5) ?? products[0];
await admin("PUT", `/api/admin/products/${p.id}/stock`, { qty: 50 });
r = await shop("GET", `/api/owner/products?q=${p.id}`);
check("a new store starts with an empty shelf", r.data.items.find((x) => x.id === p.id)?.stock === 0, r.data.items[0]);
r = await (async () => { const s = session(); return s("GET", `/api/products/${p.id}?areaId=pamarru`); })();
check("shoppers in the store's area see its stock", r.data.product.stock === 0, r.data.product);
r = await anon("GET", `/api/products/${p.id}?areaId=vuyyuru-town`);
check("shoppers elsewhere see the main store's stock", r.data.product.stock === 50, r.data.product);

const phone = randomPhone("8");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
const orderIn = (pincode, town, qty = 2, kind = "cod") =>
  shopper("POST", "/api/orders", { items: { [p.id]: qty }, address: `Home · 1-2, Main Road, ${town}`, pincode, payment: { kind } });
r = await orderIn("521157", "Pamarru");
check("order in the store's area needs that store's stock", r.data.error?.code === "out_of_stock", r);

r = await shop("POST", "/api/owner/stock", { items: [{ productId: p.id, qty: 10 }] });
check("store owner counts their own stock", r.data.stock?.[0]?.stock === 10, r);
check("main store's stock untouched", (await admin("GET", `/api/admin/products?q=${p.id}`)).data.items.find((x) => x.id === p.id).stock === 50);
r = await shop("PATCH", `/api/owner/products/${p.id}`, { name: "X" });
check("store owner can't change shared details", r.data.error?.code === "admin_only", r);
r = await shop("PATCH", `/api/owner/products/${p.id}`, { stock: 12 });
check("store owner sets stock on a product", r.data.product?.stock === 12, r);
r = await shop("POST", "/api/owner/products", { name: "X" });
check("a product needs its details", r.data.error?.code === "missing_field", r);
check("store owner can't open khata (shared by every store)", (await shop("GET", "/api/owner/khata")).data.error?.code === "admin_only");
check("store home counts no khata requests", (await shop("GET", "/api/owner/home")).data.waiting.khataRequests === 0);

// ---------- Orders go to the store serving the area ----------
r = await orderIn("521157", "Pamarru", 2);
const shopOrder = r.data.order;
check("order in Pamarru placed", r.status === 201 && shopOrder?.id, r);
check("it belongs to the new store", shopOrder.storeId === store.id, shopOrder);
r = await orderIn("521165", "Vuyyuru", 1);
const mainOrder = r.data.order;
check("order in Vuyyuru goes to the main store", r.status === 201 && !mainOrder.storeId, r);
check("stock taken from the right shelf", (await shop("GET", `/api/owner/products?q=${p.id}`)).data.items.find((x) => x.id === p.id).stock === 10 && (await admin("GET", `/api/admin/products?q=${p.id}`)).data.items.find((x) => x.id === p.id).stock === 49);

r = await shop("GET", "/api/owner/orders?status=open");
check("store owner sees their order", r.data.orders.some((o) => o.id === shopOrder.id), r.data.orders.map((o) => o.id));
check("store owner doesn't see the main store's order", !r.data.orders.some((o) => o.id === mainOrder.id));
r = await main("GET", "/api/owner/orders?status=open&limit=200");
check("main owner doesn't see the new store's order", !r.data.orders.some((o) => o.id === shopOrder.id) && r.data.orders.some((o) => o.id === mainOrder.id));
check("other store's order is 'not found'", (await shop("GET", `/api/owner/orders/${mainOrder.id}`)).status === 404);
check("other store's order can't be moved", (await shop("POST", `/api/owner/orders/${mainOrder.id}/status`, { status: "accepted" })).status === 404);
check("other store's order can't be cancelled", (await main("POST", `/api/owner/orders/${shopOrder.id}/cancel`, { reason: "x" })).status === 404);
r = await admin("GET", `/api/admin/orders?status=open&storeId=${store.id}`);
check("admin sees every store and can filter by one", r.data.orders.every((o) => o.storeId === store.id) && r.data.orders.some((o) => o.id === shopOrder.id), r.data.orders.map((o) => o.id));
r = await shop("GET", "/api/owner/home");
check("store home counts only its orders", r.data.waiting.newOrders >= 1 && r.data.openOrders.latest.every((o) => o.storeId === store.id), r.data);
r = await shop("GET", "/api/owner/customers");
check("store's customers are the ones who ordered there", r.data.customers.length >= 1 && r.data.customers.every((c) => c.orders >= 1), r.data);

// ---------- What a store knows about a shared customer ----------
const shopperId = (await shopper("GET", "/api/auth/me")).data.user.id;
const address = (line1, area, pincode) => ({ label: "Home", name: "Lakshmi", phone, line1, area, city: area, state: "Andhra Pradesh", pincode });
await shopper("POST", "/api/me/addresses", address("1-2, Main Road", "Pamarru", "521157"));
await shopper("POST", "/api/me/addresses", address("9-9, Secret Lane", "Vuyyuru", "521165"));
await main("PATCH", `/api/owner/customers/${shopperId}`, { note: "main store note" });
r = await shop("PATCH", `/api/owner/customers/${shopperId}`, { note: "pamarru note" });
check("store owner writes their own note", r.data.note?.text === "pamarru note", r);
r = await main("GET", `/api/owner/customers/${shopperId}`);
check("it doesn't replace the main store's note", r.data.note?.text === "main store note" && r.data.customer.addresses.length === 2, r.data);
r = await shop("GET", `/api/owner/customers/${shopperId}`);
check("a store sees its own note, and only the address it delivers to", r.data.note?.text === "pamarru note" && r.data.customer.addresses.map((a) => a.pincode).join() === "521157", r.data);
await shopper("POST", "/api/me/khata", { name: "Lakshmi" });
await admin("PATCH", `/api/admin/khata/${shopperId}`, { action: "approve", limit: 5000 });
check("main owner sees the khata", (await main("GET", `/api/owner/customers/${shopperId}`)).data.khata?.limit === 5000);
r = await shop("GET", `/api/owner/customers/${shopperId}`);
check("a store doesn't see khata or email", r.data.khata === null && r.data.customer.email === null, r.data);
r = await shop("GET", "/api/owner/customers");
check("the customer list shows the store's own note", r.data.customers.find((c) => c.id === shopperId)?.note === "pamarru note", r.data);

r = await shop("GET", "/api/owner/sales?days=1");
check("store's sales count only its orders", r.data.orders >= 1 && r.data.sales >= shopOrder.total, r.data);

// ---------- Packers belong to a store ----------
const packer = session();
packer.use((await packer("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })).data.token);
const packerReach = async (call, mine, others) => {
  const list = (await call("GET", `/api/admin/orders?limit=200&storeId=${others.storeId ?? "main"}`)).data.orders.map((o) => o.id);
  const tries = await Promise.all([
    call("GET", `/api/admin/orders/${others.id}`),
    call("POST", `/api/staff/orders/${others.id}/status`, { status: "accepted" }),
    call("PUT", `/api/staff/orders/${others.id}/packing`, { lines: { [p.id]: { picked: 1 } } }),
  ]);
  return list.includes(mine.id) && !list.includes(others.id) && tries.every((x) => x.status === 404) && (await call("GET", `/api/admin/orders/${mine.id}`)).status === 200;
};
check("a packer without a store works only on the main store's orders", await packerReach(packer, mainOrder, shopOrder));
// Packers come from the admin page.
check("packer list needs the admin", (await packer("GET", "/api/admin/packers")).status === 403);
r = await admin("POST", "/api/admin/packers", { name: "Gowri", pin: "12", storeId: store.id });
check("short packer PIN refused", r.data.error?.code === "bad_field", r);
r = await admin("POST", "/api/admin/packers", { name: "Gowri", pin: "5824", storeId: "ST99" });
check("unknown store refused", r.data.error?.code === "bad_store", r);
r = await admin("POST", "/api/admin/packers", { name: "Gowri", pin: "5824", storeId: store.id });
check("admin adds a packer for the store", r.status === 201 && r.data.packer.storeId === store.id && /^PK\d+$/.test(r.data.packer.id) && !JSON.stringify(r.data).includes("pinHash"), r);
const packerId = r.data.packer.id;
check("admin lists packers", (await admin("GET", "/api/admin/packers")).data.packers.some((x) => x.id === packerId));
const packer2 = session();
check("wrong packer PIN refused", (await packer2("POST", "/api/staff/login", { staffId: packerId, pin: "0000" })).status === 401);
r = await packer2("POST", "/api/staff/login", { staffId: packerId.toLowerCase(), pin: "5824" });
check("the new packer logs in with the admin's PIN", r.status === 200 && r.data.staff?.storeId === store.id && r.data.staff.name === "Gowri", r);
{
  packer2.use(r.data.token);
  check("the store's packer works only on its orders", await packerReach(packer2, shopOrder, mainOrder));
  r = await packer2("PUT", `/api/admin/products/${p.id}/stock`, { qty: 10 });
  check("the store's packer counts only its shelf", r.status === 200 && (await admin("GET", `/api/admin/products?q=${p.id}`)).data.items.find((x) => x.id === p.id).stock === 49 && (await packer2("GET", `/api/admin/products?q=${p.id}`)).data.items.find((x) => x.id === p.id).stock === 10, r);
}
r = await admin("PATCH", `/api/admin/packers/${packerId}`, { pin: "7719" });
check("new PIN logs the packer out", r.status === 200 && (await packer2("GET", "/api/admin/orders")).status === 401, r);
r = await packer2("POST", "/api/staff/login", { staffId: packerId, pin: "7719" });
packer2.use(r.data.token);
await admin("PATCH", `/api/admin/packers/${packerId}`, { active: false });
check("blocked packer is logged out", (await packer2("GET", "/api/admin/orders")).status === 401);
check("blocked packer can't log in", (await packer2("POST", "/api/staff/login", { staffId: packerId, pin: "7719" })).status === 401);

// ---------- Riders belong to a store ----------
const riderPhone = randomPhone("9");
r = await admin("POST", "/api/admin/riders", { name: "Ravi P", phone: riderPhone, pin: "4321", storeId: store.id });
check("admin adds a rider for the store", r.status === 201 && r.data.rider.storeId === store.id, r);
const riderId = r.data.rider.id;
r = await shop("GET", "/api/owner/riders");
check("store owner sees their rider", r.data.riders.some((x) => x.id === riderId) && r.data.riders.every((x) => x.storeId === store.id), r.data.riders.map((x) => [x.id, x.storeId]));
check("main owner doesn't", !(await main("GET", "/api/owner/riders")).data.riders.some((x) => x.id === riderId));
rider.use((await rider("POST", "/api/rider/login", { riderId, pin: "4321" })).data.token);
await rider("PATCH", "/api/rider/me", { online: true });
await shop("POST", `/api/owner/orders/${shopOrder.id}/status`, { status: "accepted" });
await main("POST", `/api/owner/orders/${mainOrder.id}/status`, { status: "accepted" });
r = await rider("GET", "/api/rider/orders");
const avail = (r.data.available ?? []).map((o) => o.id);
check("rider is offered only their store's orders", avail.includes(shopOrder.id) && !avail.includes(mainOrder.id), r.data);
r = await rider("POST", `/api/rider/orders/${mainOrder.id}/accept`);
check("rider can't take another store's order", r.status === 404, r);
r = await main("PUT", `/api/owner/orders/${mainOrder.id}/rider`, { riderId });
check("main owner can't give their order to another store's rider", r.data.error?.code === "other_store", r);
r = await shop("PUT", `/api/owner/orders/${shopOrder.id}/rider`, { riderId });
check("store owner gives the order to their rider", r.status === 200, r);

// ---------- Open/closed switch ----------
r = await shop("PATCH", "/api/owner/settings", { openHour: 3 });
check("store owner can't change shared hours", r.data.error?.code === "admin_only", r);
r = await shop("PATCH", "/api/owner/settings", { forceClosed: true });
check("store owner closes their store", r.data.store?.open === false, r);
r = await orderIn("521157", "Pamarru", 1);
check("no orders in its areas while closed", r.data.error?.code === "store_closed", r);
r = await orderIn("521165", "Vuyyuru", 1);
check("the main store still takes orders", r.status === 201, r);
await main("POST", `/api/owner/orders/${r.data.order.id}/cancel`, { reason: "test" });
await shop("PATCH", "/api/owner/settings", { forceClosed: false });

// ---------- Reset, phone change, turning off ----------
r = await admin("POST", `/api/admin/stores/${store.id}/reset-login`, {});
check("admin resets a forgotten password", r.status === 200 && r.data.password && r.data.store.owner.mustChangePassword, r);
check("reset signs the owner out", (await shop("GET", "/api/owner/home")).status === 401);
password = r.data.password;
r = await shop("POST", "/api/owner/login", { phone: ownerPhone, password });
check("owner logs in with the reset password", r.status === 200 && r.data.mustChangePassword === true, r);
shop.use(r.data.token);
// Sent from another address, so the owner's own login stays open for the checks below.
const token = r.data.token;
const guess = async (current) => (await fetch(`${BASE}/api/owner/password`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}`, "x-forwarded-for": "10.9.9.9" }, body: JSON.stringify({ current, next: "newpass1" }) })).json();
let g;
for (let i = 0; i < 5; i++) g = await guess(`guess-${i}`);
check("wrong current password refused", g.error?.code === "bad_password", g);
g = await guess(password);
check("password can't be guessed on the change page", g.error?.code === "login_locked", g);

// Many saves at once: none may undo another.
r = await Promise.all([
  ...["A", "B", "C"].map((n) => admin("POST", "/api/admin/stores", { name: `Pakkinti Basket Pamarru ${n}`, owner: { name: n, phone: randomPhone("6") } })),
  admin("PATCH", `/api/admin/stores/${store.id}`, { address: "New address" }),
]);
const made = r.slice(0, 3).map((x) => x.data.store?.id);
const listed = (await admin("GET", "/api/admin/stores")).data.stores;
check("stores saved at the same moment are all kept", new Set(made).size === 3 && made.every((id) => listed.some((s) => s.id === id)) && listed.find((s) => s.id === store.id).address === "New address", { made, listed: listed.map((s) => s.id) });
for (const id of made) await admin("PATCH", `/api/admin/stores/${id}`, { active: false });

r = await admin("PATCH", `/api/admin/stores/${store.id}`, { areaIds: ["pamarru"], name: "Pakkinti Basket Pamarru Main Road" });
check("admin edits areas and name", r.data.store?.areaIds.length === 1 && r.data.store.name === "Pakkinti Basket Pamarru Main Road", r);
check("name change keeps the owner logged in", (await shop("GET", "/api/owner/me")).data.store?.name === "Pakkinti Basket Pamarru Main Road");
r = await admin("PATCH", `/api/admin/stores/${store.id}`, { active: false });
check("admin turns the store off", r.data.store?.active === false, r);
check("turned-off store's owner is signed out", (await shop("GET", "/api/owner/home")).status === 401);
r = await shop("POST", "/api/owner/login", { phone: ownerPhone, password });
check("turned-off store can't log in", r.data.error?.code === "store_off", r);
r = await admin("GET", "/api/admin/stores");
check("its areas go back to the main store", r.data.areas.find((a) => a.id === "pamarru").storeId === "main", r.data.areas.find((a) => a.id === "pamarru"));

// ---------- Tidy up ----------
await shop("POST", `/api/owner/orders/${shopOrder.id}/cancel`, { reason: "test" }); // 401 now; admin cancels instead
await admin("POST", `/api/admin/orders/${shopOrder.id}/cancel`, { reason: "test" });
await admin("POST", `/api/admin/orders/${mainOrder.id}/cancel`, { reason: "test" });
await admin("PATCH", `/api/admin/riders/${riderId}`, { active: false });
await admin("PATCH", "/api/admin/settings", { openHour: 6, closeHour: 1, forceClosed: false, lateFee: 15, autoSurge: true });

console.log(`\nAll ${passed} store checks passed.`);
