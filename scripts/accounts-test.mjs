// End-to-end check of the wallet, khata, family and regular-list API. Start the app first, then:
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
for (const p of ["/api/me/wallet", "/api/me/khata", "/api/me/regular-list", "/api/family"]) {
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

// ---- Khata ----
r = await other("POST", "/api/me/khata", {});
check("new customer's khata waits for the store", r.status === 201 && r.data.khata.status === "pending", r);
check("can't ask twice", (await other("POST", "/api/me/khata", {})).status === 409);
check("customers can't see the store's khata list", (await other("GET", "/api/admin/khata")).status === 401);
r = await guest("POST", "/api/admin/login", { email: process.env.ADMIN_EMAIL || "admin@pakkintibasket.in", password: process.env.ADMIN_PASSWORD || "basket1234" });
check("store admin logs in", r.status === 200 && r.data.token, r);
const admin = as(r.data.token);
const strangerId = (await other("GET", "/api/me")).data.user.id;
r = await admin("GET", "/api/admin/khata");
check("store sees the request", r.data.khatas?.some((k) => k.userId === strangerId && k.status === "pending"), r);

// ---- Orders ----
const pick = (await guest("GET", "/api/products?category=dairy-breakfast&inStock=1&sort=price-desc&limit=20")).data.items.find((p) => p.stock > 15 && p.price <= 200);
const place = (call, qty, kind, more = {}) =>
  call("POST", "/api/orders", { items: { [pick.id]: qty }, address: "Home, Main Road, Vuyyuru 521165", pincode: "521165", payment: { kind }, ...more });
const billOf = async (qty) => (await guest("POST", "/api/cart/quote", { items: { [pick.id]: qty } })).data.total;

r = await place(other, 1, "khata");
if (r.data.error?.code === "store_closed") {
  console.log("! store is closed right now (6 AM to 1 AM IST), skipping order checks");
} else {
  check("khata order refused before approval", r.status === 409 && r.data.error.code === "khata_not_active", r);
  const one = await billOf(1);
  r = await admin("PATCH", `/api/admin/khata/${strangerId}`, { action: "approve", limit: one * 2 });
  check("store approves with a limit", r.data.khata?.status === "approved" && r.data.khata.limit === one * 2, r);

  // Three at once, room for two: the limit must hold.
  let rs = await Promise.all([1, 1, 1].map((q) => place(other, q, "khata")));
  check("khata limit holds for orders at the same moment", rs.filter((x) => x.status === 201).length === 2 && rs.some((x) => x.data.error?.code === "khata_limit"), rs.map((x) => x.data.error ?? x.status));
  const khataIds = rs.filter((x) => x.status === 201).map((x) => x.data.order.id);
  r = await other("GET", "/api/me/khata");
  check("dues add up", r.data.khata.due === one * 2 && r.data.khata.available === 0 && r.data.khata.purchases.length === 2, r);
  await other("POST", `/api/orders/${khataIds[0]}/cancel`, {});
  r = await other("GET", "/api/me/khata");
  check("cancelled order drops off the khata", r.data.khata.due === one, r);
  check("no wallet refund for a khata order", (await other("GET", "/api/me/wallet")).data.balance === 0);
  check("customer can't claim a cash payment", (await other("POST", "/api/me/khata/pay", { amount: 1, method: "Cash at store" })).status === 400);
  check("can't pay more than is due", (await other("POST", "/api/me/khata/pay", { amount: one + 1 })).status === 400);
  r = await other("POST", "/api/me/khata/pay", { amount: 10, method: "UPI" });
  check("pay part of the khata", r.data.khata?.due === one - 10, r);

  // Missing item on a khata order comes off the khata.
  check("no problem report before delivery", (await other("POST", `/api/orders/${khataIds[1]}/issues`, { productId: pick.id, kind: "missing" })).status === 409);
  await admin("POST", `/api/admin/orders/${khataIds[1]}/status`, { status: "delivered" });
  r = await other("POST", `/api/orders/${khataIds[1]}/issues`, { productId: pick.id, kind: "missing" });
  if (r.data.error?.code === "not_delivered") console.log("! couldn't mark the order delivered, skipping problem-report checks");
  else {
    check("missing item reported", r.status === 201 && r.data.issue.refund === pick.price, r);
    await admin("POST", `/api/admin/orders/${khataIds[1]}/issues/${r.data.issue.id}`, { action: "approve" });
    r = await other("GET", "/api/me/khata");
    check("its price comes off the khata", r.data.khata.due === Math.max(0, one - 10 - pick.price), r);
    check("same item can't be reported twice", (await other("POST", `/api/orders/${khataIds[1]}/issues`, { productId: pick.id, kind: "missing" })).status === 409);
  }
  const due = (await other("GET", "/api/me/khata")).data.khata.due;
  if (due) {
    r = await admin("POST", `/api/admin/khata/${strangerId}/payments`, { amount: due });
    check("store records cash", r.status === 201 && r.data.khata.due === 0, r);
  }
  r = await admin("PATCH", `/api/admin/khata/${strangerId}`, { action: "pause" });
  check("paused khata can't be used", r.data.khata.status === "paused" && (await place(other, 1, "khata")).data.error.code === "khata_not_active", r);

  // Family limit and shared wallet
  await mom("PATCH", `/api/family/members/${sonId}`, { limit: one + 5 });
  rs = await Promise.all([place(son, 1, "kart_wallet"), place(son, 1, "kart_wallet", { orderedBy: { id: momId, name: "Sita" } })]);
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
