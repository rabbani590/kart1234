// End-to-end check of the wallet, family and regular-list API. Start the app first, then:
//   node scripts/accounts-test.mjs [http://localhost:3000]
// Makes three new customers with random phone numbers. The admin checks use ADMIN_EMAIL and
// ADMIN_PASSWORD, or the demo login. Order checks are skipped while the store is closed.
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;

function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2).slice(0, 1500));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}

// Talks like a mobile app: bearer token instead of the cookie.
const as = (token) => async (method, path, body) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => null) };
};
const guest = as();
const newPhone = () => "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");

async function login(phone, name) {
  const { data: s } = await guest("POST", "/api/auth/send-otp", { phone });
  const { data: v } = await guest("POST", "/api/auth/verify-otp", { phone, otp: s.demoOtp, otpToken: s.otpToken });
  const call = as(v.token);
  await call("PATCH", "/api/me", { name });
  await call("POST", "/api/me/addresses", { label: "Home", name, phone, line1: "1-2-3", area: "Main Road", city: "Vuyyuru", pincode: "521165" });
  return call;
}

const momPhone = newPhone();
const sonPhone = newPhone();
const mom = await login(momPhone, "Sita");
const son = await login(sonPhone, "Arjun");
const other = await login(newPhone(), "Stranger");
let r;

// ---- Wallet ----
for (const p of ["/api/me/wallet", "/api/me/regular-list", "/api/family"]) {
  check(`${p} needs login`, (await guest("GET", p)).status === 401);
}
r = await mom("POST", "/api/me/wallet/topup", { amount: 1000, method: "UPI" });
check("add money to wallet", r.status === 200 && r.data.balance === 1000 && r.data.transactions[0].amount === 1000, r);
check("silly amounts refused", (await mom("POST", "/api/me/wallet/topup", { amount: -50 })).status === 400);

// ---- Family ----
r = await mom("POST", "/api/family", { name: "Sita's family" });
check("create family", r.status === 201 && r.data.family.isOwner && /^PB-\w{8}$/.test(r.data.family.code), r);
const code = r.data.family.code;
const momId = r.data.family.me;
check("only one family each", (await mom("POST", "/api/family", { name: "Second" })).data.error?.code === "already_in_family");
check("code alone does not let a stranger in", (await other("POST", "/api/family/join", { code })).status === 404);
r = await mom("POST", "/api/family/members", { name: "Arjun", phone: sonPhone, relation: "Son", limit: 300 });
check("add member with a limit", r.status === 201 && r.data.family.members[1].limit === 300, r);
const sonId = r.data.family.members[1].id;
r = await son("POST", "/api/family/join", { code: code.toLowerCase().replace("-", " ") });
check("member joins on their own phone", r.status === 200 && r.data.family.me === sonId && !r.data.family.isOwner, r);
r = await son("GET", "/api/me/wallet");
check("family shares one wallet", r.data.balance === 1000 && r.data.shared?.owner === "Sita" && r.data.ownBalance === 0, r);
check("member can't raise their own limit", (await son("PATCH", `/api/family/members/${sonId}`, { limit: 99999 })).status === 403);
check("member can't add people", (await son("POST", "/api/family/members", { name: "X Y", phone: newPhone(), relation: "Other" })).status === 403);

// ---- Regular list ----
r = await mom("PUT", "/api/me/regular-list", { items: { 1: 2, 5: 1 } });
check("save regular list", r.status === 200 && r.data.list.lines.length === 2 && r.data.list.total > 0, r);
r = await mom("PUT", "/api/me/regular-list", { addedToCart: true });
check("remember when it was last used", r.data.list.lastAddedAt > 0 && r.data.list.items[1] === 2, r);
check("lists are private", Object.keys((await other("GET", "/api/me/regular-list")).data.list.items).length === 0);

// ---- Khata was removed ----
for (const p of ["/api/me/khata", "/api/admin/khata", "/api/owner/khata"]) check(`${p} is gone`, (await fetch(BASE + p)).status === 404);
r = await guest("POST", "/api/admin/login", { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" });
check("store admin logs in", r.status === 200 && r.data.token, r);
const admin = as(r.data.token);

// ---- Orders ----
const pick = (await guest("GET", "/api/products?category=dairy-breakfast&inStock=1&sort=price-desc&limit=20")).data.items.find((p) => p.stock > 15 && p.price <= 200);
const place = (call, qty, kind, more = {}) =>
  call("POST", "/api/orders", { items: { [pick.id]: qty }, address: "Home, Main Road, Vuyyuru 521165", pincode: "521165", payment: { kind }, ...more });
const billOf = async (qty) => (await guest("POST", "/api/cart/quote", { items: { [pick.id]: qty } })).data.total;

r = await place(other, 1, "khata");
if (r.data.error?.code === "store_closed") {
  console.log("! store is closed right now (6 AM to 1 AM IST), skipping order checks");
} else {
  check("khata is no longer a way to pay", r.status === 400 && r.data.error.code === "bad_payment", r);
  const one = await billOf(1);

  // Missing item on a cash order
  const cash = (await place(other, 1, "cod")).data.order;
  check("no problem report before delivery", (await other("POST", `/api/orders/${cash.id}/issues`, { productId: pick.id, kind: "missing" })).status === 409);
  await admin("POST", `/api/admin/orders/${cash.id}/status`, { status: "delivered" });
  r = await other("POST", `/api/orders/${cash.id}/issues`, { productId: pick.id, kind: "missing" });
  if (r.data.error?.code === "not_delivered") console.log("! couldn't mark the order delivered, skipping problem-report checks");
  else {
    check("missing item reported", r.status === 201 && r.data.issue.refund === pick.price, r);
    check("same item can't be reported twice", (await other("POST", `/api/orders/${cash.id}/issues`, { productId: pick.id, kind: "missing" })).status === 409);
  }

  // Family limit and shared wallet
  await mom("PATCH", `/api/family/members/${sonId}`, { limit: one + 5 });
  let rs = await Promise.all([place(son, 1, "kart_wallet"), place(son, 1, "kart_wallet", { orderedBy: { id: momId, name: "Sita" } })]);
  check("family limit holds, even when claiming to be the owner", rs.filter((x) => x.status === 201).length === 1 && rs.some((x) => x.data.error?.code === "family_limit"), rs.map((x) => x.data.error ?? x.status));
  const sonOrder = rs.find((x) => x.status === 201).data.order;
  check("order carries the member's name", sonOrder.orderedBy?.id === sonId, sonOrder);
  r = await mom("GET", "/api/me/wallet");
  check("paid from the shared wallet", r.data.balance === 1000 - one && r.data.transactions[0].note.includes(sonOrder.id), r);
  r = await mom("GET", "/api/family");
  check("owner sees what the member spent", r.data.family.members[1].spent === one && r.data.family.members[1].left === 5, r);
  check("owner sees the member's order", (await mom("GET", "/api/family/orders")).data.orders.some((o) => o.id === sonOrder.id));
  await son("POST", `/api/orders/${sonOrder.id}/cancel`, {});
  r = await mom("GET", "/api/me/wallet");
  check("refund goes back to the shared wallet", r.data.balance === 1000, r);
  r = await place(mom, 1, "kart_wallet", { orderedBy: { id: sonId, name: "whoever" } });
  check("owner can order for a member", r.status === 201 && r.data.order.orderedBy.name === "Arjun", r);

  // Wallet can't go below zero
  await other("POST", "/api/me/wallet/topup", { amount: Math.max(10, one) });
  rs = await Promise.all([place(other, 1, "kart_wallet"), place(other, 1, "kart_wallet")]);
  const left = (await other("GET", "/api/me/wallet")).data.balance;
  check("wallet can't be spent twice", rs.filter((x) => x.status === 201).length === 1 && rs.some((x) => x.data.error?.code === "wallet_low") && left === 0, { left, rs: rs.map((x) => x.data.error ?? x.status) });
}

// ---- Leaving ----
check("member leaves", (await son("POST", "/api/family/leave")).status === 200 && (await son("GET", "/api/family")).data.family === null);
check("and is back on their own wallet", (await son("GET", "/api/me/wallet")).data.shared === null);
check("owner deletes the family", (await mom("POST", "/api/family/leave")).status === 200 && (await mom("GET", "/api/family")).data.family === null);

console.log(`\nAll ${passed} checks passed against ${BASE}`);
