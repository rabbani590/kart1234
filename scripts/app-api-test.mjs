// Checks the parts of the API made for the iOS and Android apps. Start the app, then:
//   node scripts/app-api-test.mjs [http://localhost:3000]
// Signs in like an app (Bearer token, no cookies) with random phone numbers.
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
}

function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

const newPhone = () => "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
async function login(phone) {
  const { otpToken, demoOtp } = (await call("POST", "/api/auth/send-otp", { body: { phone } })).data;
  if (!demoOtp) check("OTP comes back in demo mode (this test needs OTP_MODE=demo)", false);
  return (await call("POST", "/api/auth/verify-otp", { body: { phone, otp: demoOtp, otpToken } })).data;
}

// App config
let r = await call("GET", "/api/app/config?platform=android&version=1.0.0");
check("app config", r.status === 200 && r.data.serviceAreas.length > 0 && typeof r.data.update.required === "boolean", r.data);
r = await call("GET", "/api/app/config?platform=windows");
check("unknown platform refused", r.status === 400, r.data);
r = await call("GET", "/api/app/config?platform=ios&version=abc");
check("bad version refused", r.status === 400, r.data);

// Devices
const phone = newPhone();
const { token, user } = await login(phone);
const other = await login(newPhone());
const pushToken = `test-${Math.random().toString(36).slice(2)}:abc`;
r = await call("POST", "/api/me/devices", { body: { token: pushToken, platform: "ios" } });
check("device needs login (401)", r.status === 401, r.data);
r = await call("POST", "/api/me/devices", { token, body: { token: pushToken, platform: "symbian" } });
check("unknown device platform refused", r.status === 400, r.data);
r = await call("POST", "/api/me/devices", { token, body: { token: pushToken, platform: "ios", lang: "te", appVersion: "1.0.0" } });
check("device registered, offers off by default", r.status === 201 && r.data.device.lang === "te" && r.data.device.offers === false, r.data);
r = await call("POST", "/api/me/devices", { token, body: { token: pushToken, platform: "ios", offers: true } });
check("registering again updates it", r.status === 201 && r.data.device.offers === true, r.data);

r = await call("POST", "/api/admin/notifications", { token, body: { title: "Sale", body: "10% off" } });
check("customers can't send offers", r.status === 401, r.data);

// Notifications and account deletion around a real order
r = await call("GET", "/api/me/notifications", { token });
check("inbox starts empty", r.data.unread === 0 && r.data.notifications.length === 0, r.data);
r = await call("DELETE", "/api/me", { token });
check("deletion needs confirm=true", r.status === 400 && r.data.error.code === "confirm_needed", r.data);

const [item] = (await call("GET", "/api/products?inStock=1&limit=1&sort=price-desc")).data.items;
r = await call("POST", "/api/orders", {
  token,
  body: { items: { [item.id]: 1 }, address: "1-2-3 Test Street, Vuyyuru", pincode: "521165", note: "Blue gate", spot: { lat: 16.3701, lng: 80.8466 }, payment: { kind: "upi" } },
});
let oldOrder;
if (r.status === 409 && r.data.error.code === "store_closed") {
  console.log("! store is closed right now, skipping the order checks");
} else {
  check("order placed", r.status === 201, r.data);
  const { id, total } = r.data.order;
  oldOrder = id;
  check("order keeps the marked house", r.data.order.spot?.lat === 16.3701, r.data);
  r = await call("GET", "/api/me/notifications", { token });
  const first = r.data.notifications[0];
  check("order notification in the inbox", r.data.unread === 1 && first.orderId === id && first.title === "Order placed", r.data);
  r = await call("GET", "/api/me/notifications?lang=te", { token });
  check("and in Telugu", /[\u0C00-\u0C7F]/.test(r.data.notifications[0].title), r.data);
  r = await call("POST", "/api/me/notifications/read", { token: other.token, body: { ids: [first.id] } });
  r = await call("GET", "/api/me/notifications", { token });
  check("another customer can't mark it read", r.data.unread === 1, r.data);
  r = await call("POST", "/api/me/notifications/read", { token, body: { ids: [first.id] } });
  check("mark as read", r.status === 200 && r.data.unread === 0, r.data);

  r = await call("DELETE", "/api/me?confirm=true", { token });
  check("can't delete with an order on the way", r.status === 409 && r.data.error.code === "open_orders", r.data);
  await call("POST", `/api/orders/${id}/cancel`, { token, body: { reason: "Test" } });
  r = await call("GET", "/api/me/notifications?limit=1", { token });
  check("cancel notification comes first, with a next page", r.data.notifications[0].title === "Order cancelled" && r.data.nextBefore, r.data);
  r = await call("GET", `/api/me/notifications?limit=1&before=${r.data.nextBefore}`, { token });
  check("next page", r.data.notifications[0]?.id === first.id, r.data);
  r = await call("DELETE", "/api/me?confirm=true", { token });
  check("warned about wallet money", r.status === 409 && r.data.error.code === "wallet_balance" && r.data.error.balance === total, r.data);
}
r = await call("DELETE", `/api/me/devices?token=${encodeURIComponent(pushToken)}`, { token });
check("device removed", r.status === 200, r.data);

r = await call("DELETE", "/api/me?confirm=true&forfeitWallet=true", { token });
check("account deleted", r.status === 200, r.data);
if (oldOrder) {
  const admin = await call("POST", "/api/admin/login", { body: { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" } });
  r = await call("GET", `/api/admin/orders/${oldOrder}`, { token: admin.data.token });
  const o = r.data.order;
  check("old order has no address, map point, contact or note", r.status === 200 && o.address === "Deleted customer" && !/16\.3701|80\.8466|Blue gate|Test Street/.test(JSON.stringify(r.data)) && !o.contact, r.data);
}
r = await call("GET", "/api/me", { token });
check("the old login stops working (401)", r.status === 401, r.data);
await new Promise((res) => setTimeout(res, 31_000)); // OTP resend wait
const again = await login(phone);
check("same phone signs up as a new customer", again.isNew && again.user.id !== user.id && again.user.wallet === 0, again);
r = await call("GET", "/api/orders", { token: again.token });
check("without the old orders", r.data.orders.length === 0, r.data);

for (const t of [again.token, other.token]) await call("DELETE", "/api/me?confirm=true", { token: t });
console.log(`\nAll ${passed} checks passed against ${BASE}`);
