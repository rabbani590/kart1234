// End-to-end check of registration: shops and riders register, send papers, and the admin
// answers. Also that private papers never leave through a public link, and shop and item photos.
// Start the app first, then: npm run test:partners [http://localhost:3000]
// Uses the demo logins, so run it on a computer without ADMIN_PASSWORD set.
import zlib from "node:zlib";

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
    const data = type.startsWith("image/") ? Buffer.from(await res.arrayBuffer()) : await res.json().catch(() => null);
    return { status: res.status, type, cache: res.headers.get("cache-control"), data, code: data?.error?.code };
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

/** A small real PNG in one colour. */
function png(r, g, b, size = 24) {
  const crc = (buf) => {
    let c = ~0;
    for (const x of buf) for (let i = ((c ^= x), 0); i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    return ~c >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const noise = Buffer.from(Array.from({ length: size * size }, () => Math.random() * 20));
  const rows = Buffer.concat(Array.from({ length: size }, (_, y) => Buffer.concat([Buffer.from([0]), ...Array.from({ length: size }, (_, x) => Buffer.from([r + noise[y * size + x], g, b]))])));
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
}
const pic = (...c) => png(...c).toString("base64");

const admin = session();
const anon = session();
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);

async function register(role, password, phone = randomPhone("6")) {
  const sent = (await anon("POST", "/api/auth/send-otp", { phone })).data;
  const r = await anon("POST", "/api/partner/register", { role, phone, otp: sent.demoOtp, otpToken: sent.otpToken, password });
  const me = session();
  if (r.status === 201) me.use(r.data.token);
  return { r, me, phone };
}

// ---------- The form ----------
let r = await anon("GET", "/api/partner");
check("the form's choices are public", r.data.open === true && r.data.kinds.length >= 8 && r.data.areas.length > 5, r);
const area = r.data.areas[0].id;

{
  const phone = randomPhone("6");
  const sent = (await anon("POST", "/api/auth/send-otp", { phone })).data;
  const wrong = String((Number(sent.demoOtp) + 1) % 1e6).padStart(6, "0");
  r = await anon("POST", "/api/partner/register", { role: "store", phone, otp: wrong, otpToken: sent.otpToken, password: "secret12" });
  check("a wrong login code is refused", r.status === 400 && !r.data.token, r);
  r = await anon("POST", "/api/partner/login", { phone, password: "secret12" });
  check("and nothing was registered", r.status === 401, r);
}
r = (await register("rider", "1234")).r;
check("a rider's PIN has 6 digits", r.code === "weak_password", r);

// ---------- A restaurant ----------
const cook = await register("store", "biryani9");
check("a restaurant starts a registration", cook.r.status === 201 && cook.r.data.application.status === "draft", cook.r);
const victim = await register("store", "victim12"); // someone else asks for a code to this number below
r = await cook.me("PATCH", "/api/partner/me", { status: "approved" });
check("only the form's own fields can be sent", r.code === "bad_field", r);
r = await cook.me("PATCH", "/api/partner/me", { kind: "restaurant", shopName: "Ruchi Test Kitchen", name: "Lakshmi", homeAreaId: area, about: "Home style meals" });
check("half a form can be saved", r.status === 200 && r.data.application.missing.includes("Shop address"), r);
r = await cook.me("POST", "/api/partner/submit", { consent: true });
check("an unfinished form can't be sent", r.code === "incomplete", r);

r = await cook.me("PUT", "/api/partner/papers/idProof", { data: Buffer.from("<script>alert(1)</script>".repeat(20)).toString("base64") });
check("only pictures are accepted", r.code === "bad_photo", r);
r = await cook.me("PUT", "/api/partner/papers/idProof", { data: Buffer.alloc(2_100_000, 1).toString("base64") });
check("a huge file is refused", r.status === 413, r);
r = await cook.me("PUT", "/api/partner/papers/passwords", { data: pic(1, 2, 3) });
check("unknown papers are refused", r.code === "bad_field", r);
const idPic = png(200, 10, 10);
for (const [kind, data] of [["idProof", idPic.toString("base64")], ["licence", `data:image/png;base64,${pic(10, 200, 10)}`], ["shopPhoto", pic(10, 10, 200)], ["logo", pic(200, 200, 10)], ["pharmacist", pic(1, 1, 1)]]) {
  r = await cook.me("PUT", `/api/partner/papers/${kind}`, { data });
  if (r.status !== 200) check(`uploads ${kind}`, false, r);
}
check("photos are uploaded", r.data.application.papers.filter((p) => p.sent).length === 4, r.data);
r = await cook.me("GET", "/api/partner/papers/idProof");
check("the owner sees their own paper", Buffer.from(r.data.data, "base64").equals(idPic), r.status);

await cook.me("PATCH", "/api/partner/me", { address: "Bus stand road", shopPhone: "9848011111", openHour: 0, closeHour: 0, licence: "123" });
r = await cook.me("POST", "/api/partner/submit", { consent: true });
check("a wrong FSSAI number is caught", r.code === "bad_licence", r);
await cook.me("PATCH", "/api/partner/me", { licence: "10012345000123", payout: { upi: "ruchi@okaxis" } });
r = await cook.me("POST", "/api/partner/submit", {});
check("they must agree first", r.code === "consent_needed", r);
const draftId = cook.r.data.application.id;
r = await admin("GET", `/api/admin/partners/${draftId}`);
check("the admin can't open a form that was not sent", r.status === 404, r);
r = await cook.me("POST", "/api/partner/submit", { consent: true });
check("the registration is sent", r.data.application?.status === "submitted", r);
r = await cook.me("PATCH", "/api/partner/me", { name: "Other" });
check("and can't be changed any more", r.code === "already_sent", r);

// ---------- Who can see the papers ----------
const url = `/api/admin/partners/${draftId}`;
r = await admin("GET", `${url}/papers/idProof`);
check("the admin sees the paper, and no browser keeps it", r.data.equals(idPic) && /no-store/.test(r.cache), r.cache);
r = await admin("GET", `${url}/papers/pharmacist`);
check("a paper this shop type doesn't need was deleted", r.status === 404, r);
for (const [who, call] of [["a stranger", anon], ["the person's own token", cook.me]]) {
  r = await call("GET", `${url}/papers/idProof`);
  check(`${who} can't use the admin's link`, r.status === 401 || r.status === 403, r);
}
const other = await register("rider", "482913");
r = await other.me("GET", "/api/partner/papers/idProof");
check("another person doesn't get it", r.status === 404, r);
const packer = session();
packer.use((await packer("POST", "/api/staff/login", { staffId: "PK01", pin: "1234" })).data?.token);
r = await packer("GET", `${url}/papers/idProof`);
check("a packer can't see it", r.status === 401 || r.status === 403, r);
const demoOwner = session();
demoOwner.use((await demoOwner("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data?.token);
r = await demoOwner("GET", "/api/admin/partners");
check("a store owner can't list registrations", r.status === 401 || r.status === 403, r);
r = await cook.me("GET", "/api/owner/home");
check("a registration opens no store page", r.status === 401, r);

// ---------- Answers ----------
r = await admin("GET", "/api/admin/partners");
const listed = r.data.applications.find((a) => a.id === draftId);
check("the admin has it on the list", listed && r.data.counts.submitted >= 1 && !JSON.stringify(r.data).includes("passHash"), r.data.counts);
check("the admin is told the number isn't proven", listed.phoneChecked === false, listed);
r = await admin("POST", `${url}/decision`, { action: "changes" });
check("asking for a correction needs a reason", r.code === "missing_field", r);
r = await admin("POST", `${url}/decision`, { action: "changes", message: "The licence photo is not clear." });
check("the admin asks for a correction", r.data.application.status === "changes", r);
r = await cook.me("GET", "/api/partner/me");
check("the person sees what to correct", r.data.application.message.includes("not clear"), r);
await cook.me("PUT", "/api/partner/papers/licence", { data: pic(20, 220, 20) });
r = await cook.me("POST", "/api/partner/submit", { consent: true });
check("and sends it again", r.data.application.status === "submitted", r);

const both = await Promise.all([1, 2].map(() => admin("POST", `${url}/decision`, { action: "approve", areaIds: [area], checked: true })));
check("a double click approves once", both.filter((x) => x.status === 200).length === 1 && both.some((x) => x.status === 409), both);
const storeId = both.find((x) => x.status === 200).data.application.resultId;
r = await admin("POST", `${url}/decision`, { action: "reject", message: "no" });
check("an approved one can't be rejected", r.code === "already_answered", r);
r = await admin("GET", `${url}/papers/idProof`);
check("the admin still has the papers", r.status === 200, r.status);

const owner = session();
r = await owner("POST", "/api/owner/login", { phone: cook.phone, password: "biryani9" });
check("the owner logs in with the password they chose", r.status === 200 && r.data.store.id === storeId && !r.data.mustChangePassword, r);
owner.use(r.data.token);
r = await anon("POST", "/api/partner/login", { phone: cook.phone, password: "biryani9" });
check("the registration's own login has ended", r.status === 401, r);

// ---------- Shop and item photos ----------
let shop = (await owner("GET", "/api/owner/settings")).data.shop;
check("the logo and shop photo moved to the shop", shop.logo && shop.photo && shop.about === "Home style meals", shop);
r = await anon("GET", `/photos/${shop.logo}`);
check("customers can open the logo, and browsers keep it", r.type === "image/png" && /immutable/.test(r.cache), r);
r = await owner("POST", "/api/owner/photos", { data: pic(90, 60, 30) });
check("the owner uploads an item photo", r.status === 201, r);
const itemPhoto = r.data.photo;
r = await owner("POST", "/api/owner/products", { name: "Dosa", section: "Tiffins", unit: "1 plate", price: 50, veg: true, photo: itemPhoto });
check("and adds an item with it", r.data.product?.photo === itemPhoto, r);
const item = r.data.product.id;
r = await anon("GET", `/api/shops/${storeId}`);
check("customers see the shop with its photos", r.data.items?.[0].photo === itemPhoto && r.data.shop.logo === shop.logo, r);
r = await owner("PATCH", `/api/owner/products/${item}`, { photo: "AAAAAAAAAAAAAAAAAAAAAAAA" });
check("a made-up photo id is refused", r.code === "bad_photo", r);
const second = (await owner("POST", "/api/owner/photos", { data: pic(9, 160, 30) })).data.photo;
await owner("PATCH", `/api/owner/products/${item}`, { photo: second });
r = await anon("GET", `/photos/${itemPhoto}`);
check("a replaced photo is deleted", r.status === 404, r.status);
r = await owner("PATCH", `/api/owner/products/${item}`, { price: 55 });
check("another change keeps the photo", r.data.product.photo === second && r.data.product.price === 55, r);
r = await owner("PATCH", `/api/owner/products/${item}`, { photo: "" });
check("a photo can be taken off", !r.data.product.photo && (await anon("GET", `/photos/${second}`)).status === 404, r);
r = await owner("PATCH", "/api/owner/settings", { logo: "" });
check("the logo can be taken off", r.data.shop?.logo === "" && r.data.shop.photo === shop.photo, r);
r = await admin("POST", `/api/admin/stores/${storeId}/photos`, { data: pic(1, 90, 90) });
r = await admin("PATCH", `/api/admin/stores/${storeId}`, { logo: r.data.photo });
check("the admin can set it too", r.data.store?.logo, r);
r = await demoOwner("POST", "/api/owner/photos", { data: pic(1, 1, 1) });
check("a branch's shared products take no photos from the owner", r.status === 403, r);

r = await admin("DELETE", url);
check("the admin deletes the papers", r.status === 200 && (await admin("GET", `${url}/papers/idProof`)).status === 404, r);
r = await owner("GET", "/api/owner/home");
check("and the shop keeps working", r.status === 200, r);

// ---------- A rider ----------
const { me: ride, phone: ridePhone } = other;
r = await ride("PATCH", "/api/partner/me", { shopName: "x" });
check("a rider has no shop fields", r.code === "bad_field", r);
r = await ride("PATCH", "/api/partner/me", { name: "Ravi Test", homeAreaId: area, vehicleType: "cycle", payout: { upi: "ravi" } });
check("a bicycle needs no driving licence", !r.data.application.papers.some((p) => p.kind === "drivingLicence"), r.data);
r = await ride("PATCH", "/api/partner/me", { vehicleType: "bike" });
check("a motorbike does", r.data.application.missing.includes("Driving licence") && r.data.application.missing.includes("Bike number"), r.data);
await ride("PATCH", "/api/partner/me", { vehicle: "AP 16 AB 1234", drivingLicence: "AP0162020123456" });
for (const k of ["photo", "idProof", "drivingLicence"]) await ride("PUT", `/api/partner/papers/${k}`, { data: pic(80, 80, 80) });
r = await ride("POST", "/api/partner/submit", { consent: true });
check("a wrong UPI ID is caught", r.code === "bad_upi", r);
await ride("PATCH", "/api/partner/me", { payout: { holder: "Ravi", account: "123456789012" } });
r = await ride("POST", "/api/partner/submit", { consent: true });
check("half a bank account is not enough", r.code === "incomplete", r);
await ride("PATCH", "/api/partner/me", { payout: { holder: "Ravi", account: "1234 5678 9012", ifsc: "sbin0001234" } });
r = await ride("POST", "/api/partner/submit", { consent: true });
check("the rider's registration is sent", r.data.application?.status === "submitted", r);
const rideUrl = `/api/admin/partners/${r.data.application.id}`;
r = await admin("POST", `${rideUrl}/decision`, { action: "reject", message: "Photo missing" });
r = await admin("POST", `${rideUrl}/decision`, { action: "changes", message: "Please send again" });
check("a rejected one can be opened again", r.data.application.status === "changes", r);
await ride("POST", "/api/partner/submit", { consent: true });
r = await admin("POST", `${rideUrl}/decision`, { action: "approve" });
check("the admin approves the rider", /^RD\d+$/.test(r.data.application?.resultId), r);
const riderPay = await admin("GET", `/api/admin/riders/${r.data.application.resultId}/pay`);
check("the admin's pay page shows where to pay the rider", riderPay.data.payTo?.account === "123456789012", riderPay.data);
const riderId = r.data.application.resultId;
r = await anon("POST", "/api/rider/login", { riderId: ridePhone, pin: "482913" });
check("the rider logs in with the phone number", r.data.rider?.id === riderId, r);
r = await anon("POST", "/api/rider/login", { riderId, pin: "482913" });
check("or with the rider ID", r.status === 200, r);
r = await anon("POST", "/api/rider/login", { riderId: ridePhone, pin: "000000" });
check("a wrong PIN is refused", r.status === 401, r);
r = await admin("GET", "/api/admin/riders");
check("the riders list shows no bank details", r.data.riders.some((x) => x.id === riderId) && !JSON.stringify(r.data).includes("123456789012"), r.status);

// ---------- Changing their mind ----------
const gone = await register("store", "leaving1");
await gone.me("PUT", "/api/partner/papers/idProof", { data: pic(5, 5, 5) });
r = await gone.me("DELETE", "/api/partner/me");
check("a person can delete their registration", r.status === 200 && (await gone.me("GET", "/api/partner/me")).status === 401, r);

// A new code to the same number can be asked for after 30 seconds.
console.log("  waiting for new login codes...");
await new Promise((done) => setTimeout(done, 31_000));
r = (await register("store", "stranger1", victim.phone)).r;
check("a code shown on screen can't open someone's registration", r.code === "already_started", r);
r = (await register("store", "again123", cook.phone)).r;
check("a store owner can't register again", r.code === "already_partner", r);
r = (await register("rider", "123456", ridePhone)).r;
check("nor can a rider", r.code === "already_partner", r);
await victim.me("DELETE", "/api/partner/me");

// ---------- Asking for the account to be deleted ----------
const rider = session();
rider.use((await anon("POST", "/api/rider/login", { riderId, pin: "482913" })).data.token);
const cookOwner = session();
cookOwner.use((await anon("POST", "/api/owner/login", { phone: cook.phone, password: "biryani9" })).data.token);
r = await rider("POST", "/api/rider/closing", {});
check("deleting an account must be confirmed", r.code === "confirm_needed", r);
r = await rider("POST", "/api/rider/closing", { confirm: true });
check("a rider asks for their account to be deleted", r.status === 201 && r.data.requestedAt > 0, r);
r = await rider("DELETE", "/api/rider/closing");
check("and can change their mind", r.data.requestedAt === null && (await rider("GET", "/api/rider/closing")).data.requestedAt === null, r);
await rider("POST", "/api/rider/closing", { confirm: true });
r = await cookOwner("POST", "/api/owner/closing", { confirm: true });
check("a shop owner asks too", r.status === 201, r);
r = await cookOwner("GET", "/api/admin/partners/closings");
check("only the admin sees who asked", r.status === 401 || r.status === 403, r);
const asked = (await admin("GET", "/api/admin/partners/closings")).data.closings;
const [askedRider, askedShop] = [riderId, storeId].map((ref) => asked.find((x) => x.ref === ref));
check("the admin has both on the list, with nothing to settle", askedRider?.blocker === "" && askedRider.due === 0 && askedShop?.blocker === "" && askedShop.due === 0, asked);
r = await admin("DELETE", `/api/admin/partners/closings/${askedRider.id}`);
check("the admin deletes the rider's account", r.status === 200 && (await rider("GET", "/api/rider/me")).status === 401, r);
r = await admin("DELETE", `/api/admin/partners/closings/${askedShop.id}`);
check("and the shop's", r.status === 200 && (await cookOwner("GET", "/api/owner/orders")).status === 401, r);
r = JSON.stringify([(await admin("GET", "/api/admin/riders")).data, (await admin("GET", "/api/admin/stores")).data, (await admin("GET", "/api/admin/partners?status=approved")).data]);
check("no name, phone or paper of them is left", !r.includes(ridePhone) && !r.includes(cook.phone), r.length);
r = await admin("DELETE", `/api/admin/partners/closings/${askedRider.id}`);
check("a second click finds nothing", r.status === 404, r);
await new Promise((done) => setTimeout(done, 31_000)); // a new code for the same number
r = await register("rider", "123456", ridePhone);
check("the same number can register again later", r.r.status === 201, r.r);
await r.me("DELETE", "/api/partner/me");
console.log(`\n${passed} checks passed`);
