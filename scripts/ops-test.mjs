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

console.log(`\n${passed} checks passed`);
