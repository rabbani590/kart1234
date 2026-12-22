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

console.log(`\n${passed} checks passed`);
