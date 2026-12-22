// End-to-end check of complaints: writing with photos, admin answers, closing, limits, and that
// photos stay private. Start the app first, then: npm run test:complaints [http://localhost:3000]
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
    const type = res.headers.get("content-type") ?? "";
    return { status: res.status, type, cache: res.headers.get("cache-control"), data: type.includes("json") ? await res.json() : null };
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
// The first bytes of a JPEG and some filling: enough for the server's check.
const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]).toString("base64");

const admin = session();
const owner = session();
const anon = session();
const sita = await customer();
const ravi = await customer();
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
owner.use((await owner("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);

// ---------- Writing ----------
let r = await anon("POST", "/api/me/complaints", { topic: "late", text: "x" });
check("needs login (401)", r.status === 401, r);
r = await sita("POST", "/api/me/complaints", { topic: "weather", text: "x" });
check("unknown topic refused", r.data.error?.code === "bad_field", r);
r = await sita("POST", "/api/me/complaints", { topic: "late", text: " " });
check("empty text refused", r.status === 400, r);
r = await sita("POST", "/api/me/complaints", { topic: "items", text: "Bad", photos: [Buffer.from("<html>not a photo".padEnd(200)).toString("base64")] });
check("only real pictures", r.data.error?.code === "bad_photo", r);
r = await sita("POST", "/api/me/complaints", { topic: "items", text: "Bad", photos: [jpeg, jpeg, jpeg, jpeg] });
check("up to 3 photos", r.status === 400, r);
r = await sita("POST", "/api/me/complaints", { topic: "items", text: "Bad", orderId: "KV000000" });
check("someone else's or unknown order refused", r.status === 404, r);
r = await sita("POST", "/api/me/complaints", { topic: "items", text: "Tomatoes were spoiled", photos: [jpeg, `data:image/jpeg;base64,${jpeg}`] });
check("complaint with 2 photos", r.status === 201 && /^C\d{6}$/.test(r.data.complaint.id) && r.data.complaint.status === "open" && r.data.complaint.messages[0].photos.length === 2, r);
const { id, messages } = r.data.complaint;
const photo = messages[0].photos[0];

// ---------- Photos stay private ----------
r = await sita("GET", `/api/me/photos/${photo}`);
check("the customer opens their photo", r.status === 200 && r.type === "image/jpeg" && !/public/.test(r.cache), r);
r = await admin("GET", `/api/admin/photos/${photo}`);
check("the admin opens it", r.status === 200 && r.type === "image/jpeg", r);
check("not public", (await anon("GET", `/photos/${photo}`)).status === 404);
check("not without login", (await anon("GET", `/api/me/photos/${photo}`)).status === 401);
check("not for another customer", (await ravi("GET", `/api/me/photos/${photo}`)).status === 404);
check("not on the admin address for a customer or store owner", (await sita("GET", `/api/admin/photos/${photo}`)).status === 401 && (await owner("GET", `/api/admin/photos/${photo}`)).status === 401);
check("another customer can't read or answer it", (await ravi("GET", `/api/me/complaints/${id}`)).status === 404 && (await ravi("POST", `/api/me/complaints/${id}`, { text: "hi" })).status === 404 && (await ravi("POST", `/api/me/complaints/${id}`, { close: true })).status === 404);
check("a store owner can't open complaints", (await owner("GET", "/api/admin/complaints")).status === 401);

// ---------- Answers ----------
r = await admin("GET", "/api/admin/complaints?status=open");
const seen = r.data.complaints.find((c) => c.id === id);
check("admin sees it with the customer", !!seen && seen.customer.phone.length === 10 && r.data.counts.open >= 1, r);
r = await admin("GET", `/api/admin/complaints?userId=${encodeURIComponent(seen.customer.id)}`);
check("one customer's complaints", r.data.complaints.length === 1, r);
check("an answer needs text", (await admin("POST", `/api/admin/complaints/${id}`, {})).status === 400);
r = await admin("POST", `/api/admin/complaints/${id}`, { text: "Sorry! We will send fresh ones." });
check("admin answers", r.data.complaint?.status === "answered" && r.data.complaint.messages.length === 2, r);
r = await sita("GET", "/api/me/notifications?lang=te");
const n = r.data.notifications.find((x) => x.complaintId === id);
check("customer is told, in Telugu too", n?.kind === "help" && /[\u0c00-\u0c7f]/.test(n.title) && n.body.includes("Sorry"), r.data);
r = await sita("GET", "/api/me/complaints");
check("the list shows an unread answer", r.data.complaints[0].unread === true, r);
r = await sita("GET", `/api/me/complaints/${id}`);
check("opening it marks it read", r.data.complaint.unread === false && r.data.complaint.messages[1].from === "store", r);
r = await sita("POST", `/api/me/complaints/${id}`, { text: "Thanks, when?", photos: [jpeg] });
check("customer writes back, it waits for the admin again", r.data.complaint.status === "open" && r.data.complaint.messages.length === 3, r);
r = await admin("POST", `/api/admin/complaints/${id}`, { close: true });
check("admin closes it", r.data.complaint.status === "closed", r);
r = await sita("POST", `/api/me/complaints/${id}`, { text: "Still not here" });
check("writing opens it again", r.data.complaint.status === "open", r);
r = await sita("POST", `/api/me/complaints/${id}`, { close: true });
check("customer closes it", r.data.complaint.status === "closed", r);

// ---------- Limits ----------
for (let i = 0; i < 5; i++) r = await ravi("POST", "/api/me/complaints", { topic: "other", text: `Question ${i}` });
check("5 open at a time", r.status === 201, r);
r = await ravi("POST", "/api/me/complaints", { topic: "other", text: "One more" });
check("a sixth is refused", r.data.error?.code === "too_many_open", r);
const first = (await ravi("GET", "/api/me/complaints")).data.complaints[0].id;
for (let i = 0; i < 25; i++) r = await ravi("POST", `/api/me/complaints/${first}`, { text: `More ${i}` });
check("30 messages a day", r.status === 200, r);
r = await ravi("POST", `/api/me/complaints/${first}`, { text: "And more" });
check("then it stops (429)", r.status === 429, r);

// ---------- Refund request with a photo ----------
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
r = await sita("POST", "/api/orders", { items: { 11: 3, 1: 2 }, address: "Door 4-12, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod", label: "Cash on delivery" } });
check("order placed", r.status === 201, r);
const order = r.data.order.id;
for (const status of ["accepted", "picking", "packed", "out", "delivered"]) r = await admin("POST", `/api/admin/orders/${order}/status`, { status });
check("order delivered", r.status === 200, r);
r = await sita("POST", `/api/orders/${order}/issues`, { productId: 11, kind: "damaged", photos: [jpeg] });
check("refund request with a photo", r.status === 201 && r.data.issue.photos.length === 1, r);
const proof = r.data.issue.photos[0];
r = await owner("GET", `/api/owner/orders/${order}/photos/${proof}`);
check("the order's store opens the photo", r.status === 200 && r.type === "image/jpeg", r);
check("but not a complaint photo that way", (await owner("GET", `/api/owner/orders/${order}/photos/${photo}`)).status === 404);
check("the admin opens it too", (await admin("GET", `/api/admin/photos/${proof}`)).status === 200);
r = await sita("POST", "/api/me/complaints", { topic: "late", text: "It came late", orderId: order });
check("complaint about an order", r.data.complaint?.orderId === order, r);
check("not about another customer's order", (await ravi("POST", "/api/me/complaints", { topic: "late", text: "x", orderId: order })).status === 404);

// ---------- Deleting the account ----------
r = await sita("DELETE", "/api/me?confirm=true&forfeitWallet=true");
check("account deleted", r.status === 200, r);
check("complaints and photos are gone", (await admin("GET", `/api/admin/complaints/${id}`)).status === 404 && (await admin("GET", `/api/admin/photos/${photo}`)).status === 404 && (await admin("GET", `/api/admin/photos/${proof}`)).status === 404);

console.log(`\nAll ${passed} complaint checks passed`);
