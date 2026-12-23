// End-to-end check of packet facts, food needs and gym group prices. Start the app first (demo
// logins, sample data on), then: npm run test:diet [http://localhost:3000]
import { fits, fitsAll, packSize, per100, proteinPer10 } from "../src/lib/nutrition.ts";

const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;
function check(name, cond, extra) {
  if (!cond) {
    console.error(`✗ ${name}`, extra === undefined ? "" : JSON.stringify(extra, null, 2));
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${name}`);
}
function session() {
  let token = "";
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data, code: data?.error?.code };
  };
  call.use = (t) => (token = t);
  return call;
}

// ---------- The rules ----------
const item = (unit, nutrition, food) => ({ unit, price: 50, nutrition, food });
check("pack sizes are read", packSize("4 x 70 g").g === 280 && packSize("1.5 L").ml === 1500 && packSize("12 pcs").pieces === 12 && packSize("1 bunch").g === undefined);
check("protein for ₹10 from per 100 g", proteinPer10(item("200 g", { per: "100g", protein: 50 })) === 20);
check("protein for ₹10 from one egg", proteinPer10(item("10 pcs", { per: "piece", protein: 6 })) === 12);
check("protein is not known when the pack's weight isn't", proteinPer10(item("1 bunch", { per: "100g", protein: 5 })) === null);
check("no facts: every need is unknown, never safe", ["low-sugar", "low-salt", "veg", "jain", "no-peanuts"].every((n) => fits(n, item("1 kg")) === "unknown"));
check("5 g sugar is low for food, not for a drink", fits("low-sugar", item("1 kg", { per: "100g", sugar: 5 })) === "yes" && fits("low-sugar", item("1 L", { per: "100ml", sugar: 5 })) === "no");
check("120 mg sodium is low, 121 is not", fits("low-salt", item("1 kg", { per: "100g", sodium: 120 })) === "yes" && fits("low-salt", item("1 kg", { per: "100g", sodium: 121 })) === "no");
check("a serving without a weight can't be judged", per100(item("1 plate", { per: "serving", sugar: 1 }), "sugar") === null);
check("may contain peanuts doesn't fit no peanuts", fits("no-peanuts", item("1 kg", null, { peanuts: "may" })) === "no");
check("egg is neither vegetarian nor Jain", fits("veg", item("1", null, { diet: "egg" })) === "no" && fits("jain", item("1", null, { diet: "egg" })) === "no");
check("one unknown leaves the whole answer unknown", fitsAll(["veg", "no-peanuts"], item("1", null, { diet: "veg" })).fit === "unknown");

// ---------- Packet facts through the admin ----------
const admin = session();
const anon = session();
let r = await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" });
admin.use(r.data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
await admin("PUT", "/api/admin/products/1/stock", { qty: 200 });
const facts = { nutrition: { per: "100g", protein: 12.5, sugar: 3, carbs: 60, sodium: 40 }, food: { diet: "veg", peanuts: "may" } };
r = await admin("PATCH", "/api/admin/products/1", facts);
check("the admin saves packet facts", r.status === 200, r);
r = await anon("GET", "/api/products/1");
const shown = r.data.product ?? r.data;
check("customers get them", shown.nutrition?.protein === 12.5 && shown.food?.peanuts === "may" && shown.food.jain === undefined, r.data);
for (const [name, body] of [
  ["more sugar than carbohydrate", { nutrition: { per: "100g", sugar: 70, carbs: 60 } }],
  ["120 g protein in 100 g", { nutrition: { per: "100g", protein: 120 } }],
  ["a made-up nutrient", { nutrition: { per: "100g", magic: 1 } }],
  ["a made-up unit", { nutrition: { per: "spoon", protein: 1 } }],
  ["Jain chicken", { food: { diet: "nonveg", jain: true } }],
]) {
  r = await admin("PATCH", "/api/admin/products/1", body);
  check(`refused: ${name}`, r.status === 400, r);
}
r = await admin("PATCH", "/api/admin/products/1", { nutrition: null, food: null });
r = await anon("GET", "/api/products/1");
check("facts can be taken away again", !(r.data.product ?? r.data).nutrition, r.data);
check("a customer can't change facts", [401, 403].includes((await anon("PATCH", "/api/admin/products/1", facts)).status));

// ---------- Gyms ----------
async function customer() {
  const s = session();
  const phone = "8" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
  const otp = (await s("POST", "/api/auth/send-otp", { phone })).data;
  s.use((await s("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
  return s;
}
const ravi = await customer();
const sita = await customer();
const items = { 1: 10 };
const quote = (s, over = {}) => s("POST", "/api/cart/quote", { items, areaId: "vuyyuru", ...over });
const place = (s, over = {}) => s("POST", "/api/orders", { items, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", payment: { kind: "cod" }, ...over });

check("gyms need the admin", [401, 403].includes((await ravi("GET", "/api/admin/gyms")).status));
r = await admin("GET", "/api/admin/gyms");
check("the group price starts off", r.data.price.on === false && r.data.gyms.length === 0, r.data);
check("it can't be turned on without an amount", (await admin("PATCH", "/api/admin/gyms", { on: true })).code === "no_amount");
check("more than 50 percent is refused", (await admin("PATCH", "/api/admin/gyms", { percent: 60 })).status === 400);
r = await admin("POST", "/api/admin/gyms", { name: "Fit Gym", code: "FITGYM" });
check("the admin adds a gym", r.status < 300 && r.data.gyms[0].code === "FITGYM", r);
const gym = r.data.gyms[0].id;
check("the same code twice is refused", (await admin("POST", "/api/admin/gyms", { name: "Other", code: "FITGYM" })).status === 409);
check("nobody can join while it is off", (await ravi("POST", "/api/me/gym", { code: "FITGYM" })).code === "gym_off");
r = await admin("PATCH", "/api/admin/gyms", { on: true, percent: 10, maxDiscount: 30, minOrder: 100 });
check("the admin turns it on", r.data.price.on === true, r);
const wrong = await ravi("POST", "/api/me/gym", { code: "NOSUCH" });
check("a wrong code is refused without logging out", wrong.status === 404 && wrong.code === "bad_code", wrong);
r = await ravi("POST", "/api/me/gym", { code: "fit gym" });
check("a member joins", r.status === 201 && r.data.gym.name === "Fit Gym" && r.data.price.value === 10, r);

const q1 = (await quote(ravi)).data;
const q2 = (await quote(sita)).data;
const billOf = (d) => d.quote ?? d.bill ?? d;
const [mine, theirs] = [billOf(q1), billOf(q2)];
check("the member's bill has the group price", mine.discount > 0 && mine.discount <= 30 && mine.groupPrice === true, q1);
check("another customer's bill has not", !theirs.discount && !theirs.groupPrice, q2);
check("the difference is the discount", theirs.total - mine.total === mine.discount, { mine, theirs });
r = await quote(sita, { coupon: "FITGYM" });
check("a gym code is not a coupon", r.status === 400 && r.data.error.message.includes("gym code"), r);
r = await admin("POST", "/api/admin/coupons", { code: "FLAT50", kind: "flat", value: 50, minOrder: 100 });
r = billOf((await quote(ravi, { coupon: "FLAT50" })).data);
check("a coupon takes the group price's place", r.discount === 50 && !r.groupPrice, r);
check("a coupon can't take a gym's code", (await admin("POST", "/api/admin/coupons", { code: "FITGYM", kind: "flat", value: 50, minOrder: 100 })).status === 409);

for (const n of ["first", "second"]) {
  r = await place(ravi);
  const o = r.data.order;
  check(`the ${n} order gets it`, r.status < 300 && (o.discount ?? o.totals?.discount ?? o.bill?.discount) === mine.discount, r.data);
}
r = await admin("GET", "/api/admin/gyms");
check("the admin sees members and orders, not names", r.data.gyms[0].members === 1 && r.data.gyms[0].orders === 2 && !JSON.stringify(r.data).includes("phone"), r.data);

await admin("PATCH", `/api/admin/gyms/${gym}`, { active: false });
check("a stopped gym gives no price", !billOf((await quote(ravi)).data).discount);
await admin("PATCH", `/api/admin/gyms/${gym}`, { active: true });
check("a member can leave", (await ravi("DELETE", "/api/me/gym")).data.gym === null);
await sita("POST", "/api/me/gym", { code: "FITGYM" });
r = await sita("DELETE", "/api/me?confirm=true&forfeitWallet=true");
r = await admin("GET", "/api/admin/gyms");
check("deleting the account leaves the gym", r.data.gyms[0].members === 0, r.data);
r = await admin("DELETE", `/api/admin/gyms/${gym}`);
check("the admin removes the gym", r.data.gyms.length === 0, r);
check("its code can't come back for another gym", (await admin("POST", "/api/admin/gyms", { name: "New", code: "FITGYM" })).status === 409);
r = await admin("GET", "/api/admin/changes");
check("the change log has it", JSON.stringify(r.data).includes("Gym group price"), r.status);
console.log(`\n${passed} checks passed`);
