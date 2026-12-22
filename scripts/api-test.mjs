// End-to-end check of the Pakkinti Basket API. Start the app first (npm run dev), then:
//   node scripts/api-test.mjs [http://localhost:3000]
// Uses a random phone number each run so it doesn't hit the OTP resend limit.
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let cookie = "";
let passed = 0;

async function call(method, path, body, headers = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = res.headers.get("set-cookie");
  if (set) cookie = set.split(";")[0];
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

const phone = "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

let r = await call("GET", "/api/health");
check("health", r.status === 200 && r.data.ok, r.data);

// The checks below place orders, so the store is opened all day for them (any time of the night).
await call("POST", "/api/admin/login", { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" });
await call("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false });
await call("POST", "/api/admin/logout");
cookie = "";

r = await call("GET", "/api/categories");
check("categories", r.data.categories?.length > 0);

r = await call("GET", "/api/products?q=kandipappu");
check("search by spoken name", r.data.items?.some((p) => /dal/i.test(p.name)), r.data);
const pick = (await call("GET", "/api/products?category=dairy-breakfast&inStock=1&sort=price-desc&limit=5")).data.items;
check("products by category, in stock", pick.length > 0 && pick.every((p) => p.inStock));

r = await call("GET", "/api/serviceability?pincode=521165");
check("pincode 521165 is served", r.data.serviceable === true, r.data);
for (const [pin, village] of [["521164", "Katuru"], ["521151", "Kankipadu"], ["521157", "Pamarru"], ["521250", "Pamidimukkala"], ["521247", "Meduru"]]) {
  r = await call("GET", `/api/serviceability?pincode=${pin}`);
  check(`${village} (${pin}) is served`, r.data.serviceable === true && r.data.areas.some((a) => a.name === village), r.data);
}
r = await call("GET", "/api/serviceability?pincode=520001");
check("Vijayawada 520001 is not served", r.data.serviceable === false, r.data);

r = await call("GET", "/api/orders");
check("orders need login (401)", r.status === 401, r.data);

r = await call("POST", "/api/auth/send-otp", { phone: "12345" });
check("bad phone rejected", r.status === 400);

r = await call("POST", "/api/auth/send-otp", { phone });
check("OTP sent", r.status === 200 && r.data.otpToken && /^\d{6}$/.test(r.data.demoOtp), r.data);
const { otpToken, demoOtp } = r.data;

r = await call("POST", "/api/auth/send-otp", { phone });
check("resend too soon blocked (429)", r.status === 429, r.data);

const wrong = demoOtp === "000000" ? "111111" : "000000";
r = await call("POST", "/api/auth/verify-otp", { phone, otp: wrong, otpToken });
check("wrong OTP rejected", r.status === 400 && r.data.error.code === "otp_wrong", r.data);

r = await call("POST", "/api/auth/verify-otp", { phone: "9999999999", otp: demoOtp, otpToken });
check("OTP for another phone rejected", r.status === 400);

r = await call("POST", "/api/auth/verify-otp", { phone, otp: demoOtp, otpToken });
check("correct OTP logs in", r.status === 200 && r.data.user.phone === phone && r.data.isNew && cookie, r.data);

r = await call("POST", "/api/auth/verify-otp", { phone, otp: demoOtp, otpToken });
check("OTP can't be used twice", r.status === 400 && r.data.error.code === "otp_used", r.data);

r = await call("GET", "/api/auth/me");
check("session cookie works", r.data.user?.phone === phone);

r = await call("PATCH", "/api/me", { name: "Test Shopper" });
check("update name", r.data.user?.name === "Test Shopper", r.data);

r = await call("POST", "/api/me/addresses", { label: "Home", name: "Test Shopper", phone, line1: "1-2-3", area: "Main Road", city: "Vuyyuru", pincode: "521165" });
check("add address", r.status === 201 && r.data.address.isDefault, r.data);
const addressId = r.data.address.id;

const items = { [pick[0].id]: 2, [pick[1]?.id ?? pick[0].id]: 1 };
r = await call("POST", "/api/cart/quote", { items, coupon: "FRESH10" });
check("quote with coupon", r.status === 200 && r.data.discount > 0 && r.data.total > 0, r.data);
const total = r.data.total;
const feeSum = r.data.fees.reduce((n, f) => n + f.amount, 0);
check("one ₹4 platform fee and no handling charge", r.data.fees.filter((f) => f.key === "platform").map((f) => f.amount).join() === "4" && r.data.handling === 0, r.data);
check("the total adds up", total === r.data.subtotal + r.data.delivery + feeSum - r.data.discount, r.data);

r = await call("POST", "/api/orders", { items, addressId, payment: { kind: "upi", label: "UPI · PhonePe" }, coupon: "FRESH10", expectedTotal: total + 1 });
check("order with wrong expected total refused (409)", r.status === 409 && r.data.error.code === "price_changed", r.data);

r = await call("POST", "/api/orders", { items, address: "1 Road, Hyderabad", pincode: "500001", areaId: "vuyyuru-town", payment: { kind: "cod" } });
check("order outside the delivery area refused", r.data?.error?.code === "not_serviceable" || r.data?.code === "not_serviceable", r.data);
r = await call("POST", "/api/orders", { items: { 999999: 1 }, addressId, payment: { kind: "cod" } });
check("unknown product refused", r.status === 400, r.data);

const indiaDate = (days) => new Date(Date.now() + 5.5 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);
const slot = { date: indiaDate(1), window: "5 – 7 PM" };
r = await call("POST", "/api/orders", { items, addressId, payment: { kind: "upi", label: "UPI · PhonePe" }, slot: { ...slot, date: indiaDate(-1) } });
check("a delivery time that has passed is refused", r.data?.error?.code === "bad_slot" || r.data?.error?.code === "store_closed", r.data);
r = await call("POST", "/api/orders", { items, addressId, payment: { kind: "upi", label: "UPI · PhonePe" }, coupon: "FRESH10", expectedTotal: total, slot, note: "Leave at the gate", platformFee: { amount: 0, paidBy: "shop" }, fees: [] });
const storeClosed = r.status === 409 && r.data.error.code === "store_closed";
if (storeClosed) {
  console.log("! store is closed right now (6 AM to 1 AM IST), skipping order checks");
} else {
  check("order placed", r.status === 201 && r.data.order.total === total && r.data.order.status === "placed", r.data);
  const id = r.data.order.id;
  check("the fee is the server's, whatever the browser sends", r.data.order.platformFee?.amount === 4 && r.data.order.platformFee.paidBy === "customer" && r.data.order.fees.some((f) => f.key === "platform" && f.amount === 4), r.data);
  check("the picked time and the instructions stay on the order", r.data.order.slot?.date === slot.date && r.data.order.slot.window === slot.window && r.data.order.note === "Leave at the gate", r.data);

  r = await call("GET", "/api/orders");
  check("order in history", r.data.orders.some((o) => o.id === id));

  r = await call("GET", `/api/products/${pick[0].id}`);
  check("stock went down", r.data.product.stock === pick[0].stock - 2, { before: pick[0].stock, after: r.data.product.stock });

  r = await call("POST", `/api/orders/${id}/cancel`, { reason: "Changed my mind" });
  check("cancel refunds to wallet", r.status === 200 && r.data.order.status === "cancelled" && r.data.order.cancel.refund === total, r.data);

  r = await call("GET", "/api/me/wallet");
  check("wallet credited", r.data.balance === total, r.data);
}

r = await call("POST", "/api/auth/logout");
check("logout", r.status === 200);
cookie = "";
r = await call("GET", "/api/auth/me");
check("logged out", r.data.user === null);

console.log(`\nAll ${passed} checks passed against ${BASE}`);
