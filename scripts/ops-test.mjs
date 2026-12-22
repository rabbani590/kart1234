// End-to-end check of the admin's own tools: change log, towns, featured products, referrals,
// messages to customers and reports. Start the app first (demo logins), then:
//   npm run test:ops [http://localhost:3000]
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;

function session() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const c of res.headers.getSetCookie?.() ?? []) cookie = [cookie, c.split(";")[0]].filter(Boolean).join("; ");
    return { status: res.status, data: await res.json().catch(() => null) };
  };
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
let r = await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
check("admin logs in", r.status === 200, r.data);
r = await owner("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" });
check("owner logs in", r.status === 200, r.data);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });

// ---------- Log of changes ----------
r = await anon("GET", "/api/admin/changes");
check("the change log needs the admin login", r.status === 401);
r = await owner("GET", "/api/admin/changes");
check("an owner can't read it", r.status === 401);
r = await admin("POST", "/api/admin/products", { name: "Log Mangoes", brand: "Pakkinti Fresh", category: "fruits-vegetables", subcategory: "Fresh Fruits", unit: "1 kg", price: 120, mrp: 150, stock: 50 });
const mango = r.data.product;
await admin("PATCH", `/api/admin/products/${mango.id}`, { price: 110 });
await owner("PATCH", `/api/owner/products/${mango.id}`, { price: 105 });
await admin("PATCH", `/api/admin/products/${mango.id}`, { price: 105, stock: 40 }); // nothing to log
r = await admin("GET", "/api/admin/changes?q=log+mangoes");
const [byOwner, byAdmin, added] = r.data.changes;
check("new product, admin's price and owner's price are logged; stock is not", r.data.changes.length === 3 && added.fields[0].field === "added", r.data);
check("the log says who, from what and to what", byOwner.by.role === "owner" && byAdmin.by.role === "admin" && byAdmin.fields[0].from === 120 && byAdmin.fields[0].to === 110 && byOwner.fields[0].to === 105, r.data);
await admin("PATCH", "/api/admin/settings", { surgeFee: 35, zones: { katuru: { fee: 12 } } });
r = await admin("GET", "/api/admin/changes?kind=setting&limit=2");
check("setting and delivery fee changes are logged", r.data.changes.some((c) => c.fields.some((f) => f.field === "surgeFee" && f.to === 35)) && r.data.changes.some((c) => c.ref === "katuru" && c.fields[0].to === 12), r.data);
const seen = [];
for (let next = ""; next !== null; ) {
  r = await admin("GET", `/api/admin/changes?limit=2${next ? `&after=${encodeURIComponent(next)}` : ""}`);
  seen.push(...r.data.changes.map((c) => c.id));
  next = r.data.next;
}
check("paging shows every change once", new Set(seen).size === seen.length && seen.length >= 6, seen);
r = await admin("GET", "/api/admin/changes?kind=nope");
check("an unknown kind is refused", r.status === 400);

// ---------- Towns ----------
r = await anon("GET", "/api/serviceability?pincode=521301");
check("Gudivada is not served yet", r.data.serviceable === false, r.data);
const gudivada = { name: "Gudivada", cityTe: "గుడివాడ", pincode: "521301", etaMinutes: 45, lat: 16.435, lng: 80.993, villages: [["Lingavaram", "లింగవరం"], ["Motur"]], fee: 20 };
r = await owner("POST", "/api/admin/areas", gudivada);
check("only the admin adds towns", r.status === 401);
for (const [field, value] of [["pincode", "52130"], ["lat", 51.5], ["lat", undefined], ["etaMinutes", 0], ["fee", 999], ["cityTe", "Gudivada"], ["name", ""]]) {
  r = await admin("POST", "/api/admin/areas", { ...gudivada, [field]: value });
  check(`a town with a bad ${field} is refused`, r.status === 400, r.data);
}
r = await admin("POST", "/api/admin/areas", gudivada);
check("admin adds a town", r.status === 201 && r.data.area.id === "gudivada" && r.data.area.city === "Gudivada", r.data);
r = await admin("POST", "/api/admin/areas", { ...gudivada, name: "gudivada" });
check("the same town twice is refused", r.status === 409, r.data);
r = await anon("GET", "/api/serviceability?pincode=521301");
check("customers can pick it by pincode", r.data.serviceable && r.data.area.id === "gudivada", r.data);
r = await anon("GET", "/api/serviceability?lat=16.44&lng=80.99");
check("and by GPS", r.data.area?.id === "gudivada", r.data);
r = await anon("GET", "/api/app/config?platform=android&version=1.0.0");
check("the phone app gets it", r.data.serviceAreas.some((a) => a.id === "gudivada" && a.villages.includes("Motur")), r.data.serviceAreas);
r = await anon("GET", "/api/store?areaId=gudivada");
check("its delivery fee is charged", r.data.fees.some((f) => f.key === "zone" && f.amount === 20) && r.data.addedAreas[0].id === "gudivada", r.data);
async function customer() {
  const s = session();
  const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const otp = (await s("POST", "/api/auth/send-otp", { phone })).data;
  s.user = (await s("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.user;
  return s;
}
const order = (s, extra = {}) => s("POST", "/api/orders", { items: { [mango.id]: 2 }, address: "1-2, Main Road, Lingavaram", pincode: "521301", payment: { kind: "cod" }, ...extra });
const buyer = await customer();
r = await order(buyer);
check("an order there is accepted with its fee", r.status === 201 && r.data.order.areaId === "gudivada" && r.data.order.fees.some((f) => f.amount === 20), r.data);
r = await admin("PATCH", "/api/admin/areas/gudivada", { paused: true, etaMinutes: 50 });
check("admin edits and pauses it", r.data.area?.etaMinutes === 50, r.data);
r = await order(buyer);
check("no orders while it is paused", r.data.error?.code === "zone_paused", r.data);
r = await admin("PATCH", "/api/admin/areas/gudivada", { paused: false, villagesOnly: true });
r = await order(buyer, { address: "5-6, Station Road" });
check("listed villages only: another place in the pincode is refused", r.data.error?.code === "not_serviceable", r.data);
r = await admin("PATCH", "/api/admin/areas/katuru", { etaMinutes: 5 });
check("the first areas can't be edited here", r.status === 404);
r = await admin("POST", "/api/admin/stores", { name: "Gudivada branch", areaIds: ["gudivada"], owner: { name: "Ravi", phone: "9" + String(Date.now()).slice(-9), password: "secret12" } });
check("a store can serve the new town", r.status === 201, r.data);
const branch = r.data.store.id;
r = await admin("DELETE", "/api/admin/areas/gudivada");
check("a town a store serves can't be removed", r.status === 409, r.data);
await admin("PATCH", `/api/admin/stores/${branch}`, { areaIds: [], active: false });
r = await admin("DELETE", "/api/admin/areas/gudivada");
check("admin removes the town", r.status === 200, r.data);
r = await anon("GET", "/api/serviceability?pincode=521301");
check("it is gone for customers", r.data.serviceable === false);
r = await admin("GET", "/api/admin/changes?kind=town");
check("town changes are in the log", r.data.changes.length >= 4 && r.data.changes[0].fields[0].field === "removed", r.data);
r = await buyer("GET", "/api/orders");
check("the old order still opens", r.status === 200 && r.data.orders[0].areaId === "gudivada", r.data);

// ---------- Featured products ----------
r = await anon("GET", "/api/promotions");
check("nothing is promoted until the admin chooses", r.data.featured.productIds.length === 0 && r.data.referral === null, r.data);
r = await admin("PATCH", "/api/admin/promotions", { featured: { title: "Basha's picks", ids: [mango.id, 1] } });
check("admin features products", r.status === 200 && r.data.featured.ids.length === 2, r.data);
r = await admin("PATCH", "/api/admin/promotions", { featured: { ids: [999999] } });
check("an unknown product is refused", r.status === 400, r.data);
r = await anon("GET", "/api/promotions");
check("customers see them in that order", r.data.featured.title === "Basha's picks" && r.data.featured.productIds[0] === mango.id, r.data);
r = await buyer("PATCH", "/api/admin/promotions", { referral: { on: true } });
check("a customer can't change promotions", r.status === 401);

// ---------- Referrals ----------
r = await buyer("GET", "/api/me/referral");
check("referrals start off, without a code", r.data.on === false && r.data.code === null, r.data);
r = await admin("PATCH", "/api/admin/promotions", { referral: { on: true } });
check("they can't be turned on without a reward", r.data.error?.code === "no_reward", r.data);
r = await admin("PATCH", "/api/admin/promotions", { referral: { on: true, referrerReward: 30, friendReward: 20, minOrder: 150 } });
check("admin sets the reward and turns them on", r.data.referral?.on === true, r.data);
const code = (await buyer("GET", "/api/me/referral")).data.code;
check("a customer gets a code that stays the same", code?.length === 6 && (await buyer("GET", "/api/me/referral")).data.code === code, code);
r = await buyer("POST", "/api/me/referral", { code });
check("own code refused", r.data.error?.code === "own_code", r.data);
const friend = await customer();
r = await friend("POST", "/api/me/referral", { code: "ZZZZZZ" });
check("wrong code refused", r.status === 404);
r = await friend("POST", "/api/me/referral", { code: ` ${code.toLowerCase()} ` });
check("a new customer joins with the code", r.status === 201 && r.data.joined.reward === 20 && !r.data.canJoin, r.data);
r = await friend("POST", "/api/me/referral", { code });
check("only once", r.data.error?.code === "already_used", r.data);
const vuyyuru = { address: "1-2, Main Road", pincode: "521165", areaId: "vuyyuru-town" };
const deliver = async (id) => {
  for (const status of ["accepted", "picking", "packed", "out", "delivered"]) r = await admin("POST", `/api/admin/orders/${id}/status`, { status });
  return r;
};
const wallet = async (s) => (await s("GET", "/api/me/wallet")).data.wallet?.balance ?? (await s("GET", "/api/me/wallet")).data.balance;
const [w0, f0] = [await wallet(buyer), await wallet(friend)];
let o = (await order(friend, { ...vuyyuru, items: { [mango.id]: 1 } })).data.order;
await deliver(o.id);
check("a first order below the minimum pays nothing yet", (await wallet(friend)) === f0, await wallet(friend));
// The admin stops the offer: what was promised still counts.
await admin("PATCH", "/api/admin/promotions", { referral: { on: false } });
o = (await order(friend, vuyyuru)).data.order;
check("nothing is paid when the order is only placed", (await wallet(friend)) === f0);
r = await deliver(o.id);
check("the order is delivered", r.data.order?.storeStatus === "delivered", r.data);
check("both get the promised reward", (await wallet(friend)) === f0 + 20 && (await wallet(buyer)) === w0 + 30, [await wallet(friend), await wallet(buyer)]);
o = (await order(friend, vuyyuru)).data.order;
await deliver(o.id);
check("and only once", (await wallet(friend)) === f0 + 20 && (await wallet(buyer)) === w0 + 30);
r = await buyer("GET", "/api/me/notifications");
check("the referrer is told, in their inbox", r.data.notifications.some((n) => n.kind === "wallet" && n.title.includes("30")), r.data);
r = await admin("GET", "/api/admin/promotions");
check("admin sees what was paid", r.data.referrals.rewarded === 1 && r.data.referrals.paid === 50, r.data.referrals);
r = await (await customer())("POST", "/api/me/referral", { code });
check("no new friends while it is off", r.data.error?.code === "referrals_off", r.data);
await admin("PATCH", "/api/admin/promotions", { referral: { on: true } });
r = await friend("GET", "/api/me/referral");
const late = await customer();
await order(late, vuyyuru);
r = await late("POST", "/api/me/referral", { code });
check("customers who already ordered can't use a code", r.data.error?.code === "not_new", r.data);

// ---------- Messages to all customers ----------
r = await admin("POST", "/api/admin/messages/preview", { title: "Hello" });
check("a message without text is refused", r.status === 400);
const text = { title: "Shop open on Sunday", body: "We deliver from 6 AM this Sunday.", titleTe: "ఆదివారం షాపు తెరిచి ఉంటుంది", bodyTe: "ఈ ఆదివారం ఉదయం 6 నుండి డెలివరీ చేస్తాం." };
r = await admin("POST", "/api/admin/messages/preview", text);
const to = r.data.audience.customers;
check("the preview says how many customers", to >= 4, r.data);
r = await friend("GET", "/api/me/notifications");
check("and sends nothing", !r.data.notifications.some((n) => n.title === text.title));
r = await admin("POST", "/api/admin/messages", { ...text, customers: to - 1, key: "m1" });
check("a number that isn't the confirmed one is refused", r.data.error?.code === "audience_changed", r.data);
r = await friend("POST", "/api/admin/messages", { ...text, customers: to, key: "m1" });
check("customers can't send messages", r.status === 401);
const twice = await Promise.all([1, 2].map(() => admin("POST", "/api/admin/messages", { ...text, customers: to, key: "m1" })));
check("a double tap sends it once", twice.map((x) => x.status).sort().join() === "201,409", twice);
r = await friend("GET", "/api/me/notifications?lang=te");
check("every customer has it once, in their language", r.data.notifications.filter((n) => n.title === text.titleTe).length === 1, r.data);
r = await admin("GET", "/api/admin/messages");
check("the admin sees it in the list of sent messages", r.data.sent[0].state === "sent" && r.data.sent[0].customers === to && !("key" in r.data.sent[0]), r.data);

// ---------- Reports ----------
r = await owner("GET", "/api/admin/reports/range");
check("reports are the admin's", r.status === 401);
r = await admin("GET", "/api/admin/reports/range");
const rep = r.data;
check("the report covers the last 7 days", r.status === 200 && rep.byDay.length === 7, rep);
const all = [];
for (let offset = 0, total = 1; offset < total; offset += 200) {
  r = await admin("GET", `/api/admin/orders?limit=200&offset=${offset}&since=${Date.parse(rep.range.from + "T00:00:00+05:30")}`);
  all.push(...r.data.orders);
  total = r.data.total;
}
const kept = all.filter((x) => !x.cancelledAt);
const add = (l, f) => l.reduce((n, x) => n + f(x), 0);
check("its sales are the orders' totals", rep.sales.online === add(kept, (x) => x.total) && rep.sales.orders === kept.length && rep.sales.cancelled === all.length - kept.length, rep.sales);
for (const [name, value] of [["byDay", "online"], ["byStore", "sales"], ["byArea", "sales"]]) check(`${name} adds up to the same`, add(rep[name], (x) => x[value]) === rep.sales.online, rep[name]);
check("payments add up with the counter", add(rep.byPayment, (x) => x.amount) === rep.sales.total, rep.byPayment);
check("customers: new and first-time are counted", rep.customers.new >= 4 && rep.customers.firstTime >= 3 && rep.customers.firstTime <= rep.customers.ordered, rep.customers);
check("totals of customers, shops and riders", rep.people.customers >= 4 && rep.people.riders.total >= 0 && rep.people.branches >= 1, rep.people);
r = await admin("GET", "/api/admin/dashboard");
check("the dashboard has them too", r.data.people?.customers === r.data.customers, r.data.people);
r = await owner("GET", "/api/owner/home");
check("an owner doesn't get them", r.status === 200 && !JSON.stringify(r.data).includes('"people"'));
for (const q of ["from=2026-02-31", "from=2026-12-02&to=2026-12-01", "from=2020-01-01&to=2026-12-01"]) {
  r = await admin("GET", `/api/admin/reports/range?${q}`);
  check(`bad range refused (${q})`, r.status === 400, r.data);
}

console.log(`\n${passed} checks passed`);
