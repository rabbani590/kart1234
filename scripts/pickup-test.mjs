// End-to-end check of store pickup: the bill, the order, who sees it, the code, and the switch.
// Start the app first, then: npm run test:pickup [http://localhost:3000]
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
const randomPhone = () => "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
async function customer() {
  const s = session();
  const phone = randomPhone();
  const { data } = await s("POST", "/api/auth/send-otp", { phone });
  s.use((await s("POST", "/api/auth/verify-otp", { phone, otp: data.demoOtp, otpToken: data.otpToken })).data.token);
  return s;
}

const admin = session();
const packer = session();
const owner = session();
const rider = session();
const sita = await customer();
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
packer.use((await packer("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })).data.token);
owner.use((await owner("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
rider.use((await rider("POST", "/api/rider/login", { riderId: "RD01", pin: "1234" })).data.token);
check("everyone logged in", (await rider("GET", "/api/rider/me")).status === 200 && (await owner("GET", "/api/owner/me")).status === 200);
await rider("PATCH", "/api/rider/me", { online: true });
const settings = (body) => admin("PATCH", "/api/admin/settings", body);

// The shop page and the server's bill must agree on the busy-hour fee, or the customer sees one total and pays another.
await settings({ openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: true, surgeOn: false });
const busyFlag = async () => (await sita("GET", "/api/store")).data.busy;
const aProduct = (await sita("GET", "/api/products?inStock=1&limit=20")).data.items.find((p) => p.stock > 5);
const busyFeeOnBill = async () => (await sita("POST", "/api/cart/quote", { items: { [aProduct.id]: 1 } })).data.fees.some((f) => f.key === "busy");
check("no busy-hour fee in a quiet hour", (await busyFlag()) === false && !(await busyFeeOnBill()));
for (let i = 0; i < 3; i++) {
  const c = await customer();
  const r = await c("POST", "/api/orders", { items: { [aProduct.id]: 1 }, address: "1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod" } });
  if (r.status !== 201) throw new Error("order failed: " + JSON.stringify(r.data));
}
check("other customers' orders make it a busy hour on the page and on the bill", (await busyFlag()) === true && (await busyFeeOnBill()));
await settings({ openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: true, surgeFee: 20, pickup: true, pickupAddress: "Test Road, Vuyyuru", zones: { katuru: { paused: true, fee: 15 } } });

// ---------- Bill ----------
const cart = { items: { 11: 2 }, areaId: "katuru" };
let r = await sita("POST", "/api/cart/quote", { ...cart, tip: 20 });
check("quote says where to collect", r.data.pickup?.address === "Test Road, Vuyyuru", r);
check("delivery has its charges", r.data.delivery > 0 && r.data.fees.length >= 3 && r.data.tip === 20, r);
const platform = r.data.fees.find((f) => f.key === "platform")?.amount ?? 0;
r = await sita("POST", "/api/cart/quote", { ...cart, tip: 20, pickup: true });
check("pickup: only the platform fee, no tip", r.data.delivery === 0 && r.data.fees.every((f) => f.key === "platform") && r.data.tip === 0 && r.data.total === r.data.subtotal + platform, r);
const total = r.data.total;

// ---------- Order ----------
const cod = { kind: "cod", label: "Cash on delivery" };
r = await sita("POST", "/api/orders", { ...cart, address: "Door 1, Katuru", pincode: "521164", payment: cod });
check("delivery to a paused area is refused", r.status >= 400, r);
r = await sita("POST", "/api/orders", { ...cart, pickup: true, payment: cod, expectedTotal: total, note: "Brother collects", tip: 50 });
check("pickup works there, without an address", r.status === 201 && r.data.order.total === total && r.data.order.pickup.address === "Test Road, Vuyyuru", r);
const o = r.data.order;
check("paid at the store, no rider", o.payment === "Pay at the store" && !o.rider.name && !o.tip && o.address.startsWith("Store pickup"), o);
const status = (who, id, body) => who("POST", `/api/${who === owner ? "owner" : "admin"}/orders/${id}/status`, body);
await status(packer, o.id, { status: "accepted" });
await status(packer, o.id, { status: "picking" });
r = await rider("GET", "/api/rider/orders");
check("riders don't see it", r.status === 200 && !JSON.stringify(r.data).includes(o.id), r);
check("a rider can't take it", (await rider("POST", `/api/rider/orders/${o.id}/accept`)).status === 404);
check("nor be given it", (await admin("PUT", `/api/admin/orders/${o.id}/rider`, { riderId: "RD01" })).data.error?.code === "pickup_order");
r = await status(packer, o.id, { status: "packed" });
check("the store is not shown the code", r.status === 200 && r.data.order.deliveryCode === undefined, r);
r = await sita("GET", `/api/orders/${o.id}`);
check("customer: ready to collect", r.data.order.status === "ready" && r.data.order.progress.step === 2 && /^\d{4}$/.test(r.data.order.deliveryCode), r);
const code = r.data.order.deliveryCode;
r = await sita("GET", "/api/me/notifications");
check("customer is told where and the code", r.data.notifications.some((n) => n.title === "Ready to collect" && n.body.includes(code) && n.body.includes("Test Road")), r.data);
check("a wrong code is refused", (await status(packer, o.id, { status: "delivered", code: code === "1111" ? "2222" : "1111" })).data.error?.code === "wrong_code");
r = await status(packer, o.id, { status: "delivered", code });
check("packer hands it over with the code", r.data.order?.storeStatus === "delivered" && r.data.order.paid === true, r);
r = await sita("GET", `/api/orders/${o.id}`);
check("customer: collected", r.data.order.status === "delivered" && r.data.order.progress.delivered, r);

// The Partner app's button for a packed order sends "out".
r = await sita("POST", "/api/orders", { items: { 11: 1 }, areaId: "vuyyuru-town", pickup: true, payment: cod });
const second = r.data.order.id;
for (const s of ["accepted", "picking", "packed", "out"]) r = await status(owner, second, { status: s });
check("handed over from the store app", r.data.order?.storeStatus === "delivered", r);
r = await sita("POST", "/api/orders", { items: { 11: 1 }, address: "Door 4-12, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod", label: "Pay at the store" } });
check("a delivery can't say it is paid at the store", r.data.order?.payment === "Cash on delivery", r);
check("packers still can't mark a delivery delivered", (await status(packer, r.data.order.id, { status: "delivered" })).status === 403);
await settings({ surgeOn: false });

// ---------- Local shops ----------
r = await admin("POST", "/api/admin/stores", { name: "Pickup Tiffins", kind: "restaurant", address: "Temple Street, Pamarru", phone: "9848000003", licence: "10012044000001", areaIds: ["pamarru"], homeAreaId: "pamarru", openHour: 0, closeHour: 0, owner: { name: "Owner", phone: randomPhone().replace("8", "7") } });
check("a restaurant is added", r.status === 201, r);
const { store: shop, password } = r.data;
const cook = session();
cook.use((await cook("POST", "/api/owner/login", { phone: shop.owner.phone, password })).data.token);
cook.use((await cook("POST", "/api/owner/password", { current: password, next: "tiffins-123" })).data.token);
const dish = (await cook("POST", "/api/owner/products", { name: "Idli", section: "Tiffins", unit: "1 plate", price: 40, veg: true, available: true })).data.product;
await admin("PATCH", `/api/admin/stores/${shop.id}`, { checked: true });
r = await sita("POST", "/api/orders", { items: { [dish.id]: 2 }, areaId: "vuyyuru-town", pickup: true, payment: cod });
check("its order is collected at the restaurant, also from outside its area", r.data.order?.pickup.name === "Pickup Tiffins" && r.data.order.total === 80 + platform, r);
r = await cook("GET", `/api/owner/orders/${r.data.order.id}`);
check("the restaurant sees that the customer collects it", r.data.order?.pickup?.address === "Temple Street, Pamarru", r);
await admin("PATCH", `/api/admin/stores/${shop.id}`, { active: false });

// ---------- No address yet ----------
const { pickupAddress } = (await admin("GET", "/api/admin/settings")).data.settings;
await settings({ pickupAddress: "" });
r = await sita("POST", "/api/cart/quote", { items: { 11: 1 } });
check("no address filled in: pickup from the main store is not offered", r.status === 200 && r.data.pickup === null, r);
await settings({ pickupAddress });

// ---------- Switched off, or closed ----------
await settings({ forceClosed: true });
check("not while the store is closed", (await sita("POST", "/api/orders", { items: { 11: 1 }, pickup: true, payment: cod })).data.error?.code === "store_closed");
await settings({ forceClosed: false, pickup: false });
r = await sita("POST", "/api/cart/quote", { items: { 11: 1 } });
check("switched off: not offered", r.status === 200 && r.data.pickup === null, r);
check("and refused", (await sita("POST", "/api/orders", { items: { 11: 1 }, pickup: true, payment: cod })).data.error?.code === "pickup_off");
await settings({ pickup: true, zones: { katuru: { paused: false, fee: 15 } } });

console.log(`\nAll ${passed} pickup checks passed`);
