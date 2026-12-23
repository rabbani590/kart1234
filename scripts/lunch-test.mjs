// End-to-end check of the office group lunch: starting, picking, limits, closing, one order with
// everybody's name and part, and that it can't be ordered twice.
// Start the app first, then: npm run test:lunch [http://localhost:3000]
// Uses the demo logins, so run it on a computer without ADMIN_PASSWORD set.
// To check closing by time too, start the app with a clock that can be moved and pass its file (see together-test.mjs).
import { writeFileSync } from "node:fs";

const CLOCK = process.env.TEST_CLOCK;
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
    const data = await res.json().catch(() => null);
    return { status: res.status, data, code: data?.error?.code };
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
async function customer(name) {
  const s = session();
  const phone = randomPhone("8");
  const { data } = await s("POST", "/api/auth/send-otp", { phone });
  s.use((await s("POST", "/api/auth/verify-otp", { phone, otp: data.demoOtp, otpToken: data.otpToken })).data.token);
  if (name) await s("PATCH", "/api/me", { name });
  return s;
}

const [admin, cook, other, anon] = Array.from({ length: 4 }, session);
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
async function open(who, over) {
  const made = (await admin("POST", "/api/admin/stores", { phone: "9848000001", address: "Main Road, Vuyyuru", homeAreaId: "vuyyuru-town", areaIds: ["vuyyuru-town"], openHour: 0, closeHour: 0, checked: true, owner: { name: "Owner", phone: randomPhone("7") }, ...over })).data;
  who.use((await who("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).data.token);
  who.use((await who("POST", "/api/owner/password", { current: made.password, next: "lunch-test-1" })).data.token);
  return made.store;
}
const dish = async (who, name, price, more = {}) => (await who("POST", "/api/owner/products", { name, section: "Meals", unit: "1 plate", price, veg: true, ...more })).data.product.id;
const food = await open(cook, { name: "Office Kitchen", kind: "restaurant", licence: "10012345000123" });
const veg = await open(other, { name: "Fresh Veg", kind: "vegetables", licence: "10012345000124" });
const curd = await dish(cook, "Curd rice", 60);
const meals = await dish(cook, "Full meals", 125);
const thali = await dish(cook, "Party thali", 900);
const special = await dish(cook, "Today special", 100, { stock: 2 });
const onion = (await other("POST", "/api/owner/products", { name: "Onion", section: "Vegetables", unit: "1 kg", price: 40, stock: 50 })).data.product?.id;

const [anil, bhanu, chitra, devi, noname] = await Promise.all([customer("Anil Kumar"), customer("Bhanu"), customer("Chitra"), customer("Devi"), customer()]);
const addressId = (await anil("POST", "/api/me/addresses", { label: "Work", name: "Anil", phone: "9848012345", line1: "Office 2, Main Road", area: "Vuyyuru", city: "Vuyyuru", state: "Andhra Pradesh", pincode: "521165" })).data?.address?.id;
check("the starter has an address", !!addressId);
const start = (who, over = {}) => who("POST", "/api/lunch", { shopId: food.id, areaId: "vuyyuru-town", minutes: 30, ...over });

// ---------- Starting ----------
let r = await start(anon);
check("starting needs a login", r.status === 401, r);
r = await start(anil, { shopId: veg.id });
check("only at restaurants", r.code === "restaurants_only", r);
r = await start(anil, { areaId: "kankipadu" });
check("only where the restaurant delivers", r.code === "shop_not_here", r);
r = await start(anil, { minutes: 7 });
check("only the offered times", r.code === "bad_field", r);
r = await start(anil);
const L = r.data.lunch;
check("a lunch is started", r.status === 201 && L.mine && L.status === "open" && L.people === 0 && L.link.endsWith(L.code), r);
r = await start(anil);
check("starting again gives the same one", r.data.lunch.code === L.code, r);
const at = `/api/lunch/${L.code}`;
r = await anon("GET", at);
check("anyone with the link sees the restaurant and who started it", r.data.lunch.startedBy === "Anil" && r.data.lunch.shop.name === "Office Kitchen" && !r.data.lunch.mine && r.data.lunch.picks.length === 0, r);
r = await anon("GET", "/api/lunch/NOPE1234");
check("a wrong code is not found", r.status === 404 && r.code === "lunch_not_found", r);

// ---------- Picking ----------
const pick = (who, items, more = {}) => who("PUT", `${at}/picks`, { items, ...more });
r = await pick(anon, { [curd]: 1 });
check("picking needs a login", r.status === 401, r);
r = await pick(noname, { [curd]: 1 });
check("a person without a name is asked for it", r.code === "name_needed", r);
r = await pick(noname, { [curd]: 1 }, { name: "Eswar" });
check("the name is saved with the first pick", r.status === 200 && r.data.lunch.myName === "Eswar" && (await noname("GET", "/api/me")).data.user.name === "Eswar", r);
r = await pick(bhanu, { [onion]: 1 });
check("another shop's items are refused", r.code === "other_shop", r);
r = await pick(bhanu, { [curd]: 7 });
check("one person can't pick for everybody", r.code === "too_many_items", r);
r = await pick(bhanu, { [curd]: 2 });
r = await pick(bhanu, { [meals]: 1 });
check("a new pick takes the place of the old one", r.data.lunch.picks.length === 1 && r.data.lunch.picks[0].subtotal === 125 && r.data.lunch.people === 2, r);
check("others don't see everyone's dishes or the bill", r.data.lunch.picks.every((p) => p.me) && r.data.lunch.bill === null, r);
await pick(chitra, { [special]: 2 });
r = await pick(devi, { [special]: 1 });
check("two people can't pick the last plate", r.code === "out_of_stock", r);
r = await pick(devi, { [thali]: 3 });
check("a lunch over the cash limit is refused", r.code === "lunch_too_big", r);
r = await pick(devi, { [curd]: 1 });
check("a refused pick changes nothing for the others", r.data.lunch.people === 4, r);
await pick(anil, { [curd]: 1, [meals]: 1 });
r = await anil("GET", `${at}?addressId=${addressId}`);
let me = r.data.lunch;
check("the starter sees all picks and the bill", me.people === 5 && me.picks.length === 5 && me.bill.subtotal === 60 + 125 + 200 + 60 + 185 && me.bill.total > me.bill.subtotal && me.problem === null, r);
r = await bhanu("DELETE", `${at}/picks?person=${me.picks[0].id}`);
check("nobody else can take a person off", r.code === "forbidden", r);
r = await devi("DELETE", `${at}/picks`);
check("a person leaves", r.data.lunch.people === 4 && r.data.lunch.picks.length === 0, r);
await cook("PATCH", `/api/owner/products/${special}`, { stock: 0 });
r = await anil("GET", at);
check("a dish that sold out is shown to the starter", !!r.data.lunch.problem && r.data.lunch.picks.find((p) => p.name === "Chitra").lines[0].gone, r);
r = await anil("DELETE", `${at}/picks?person=${r.data.lunch.picks.find((p) => p.name === "Chitra").id}`);
check("the starter takes a person off", r.data.lunch.people === 3 && r.data.lunch.problem === null, r);
r = await bhanu("GET", "/api/lunch");
check("people find their lunch again without the link", r.data.lunches[0]?.code === L.code, r);

// ---------- Closing ----------
if (CLOCK) {
  writeFileSync(CLOCK, String(31 * 60_000));
  r = await pick(devi, { [curd]: 1 });
  check("after the time nobody can pick", r.code === "lunch_closed", r);
  r = await anil("GET", at);
  check("the starter can still order", r.data.lunch.status === "closed" && !!r.data.lunch.bill, r);
}
r = await bhanu("POST", `${at}/more-time`);
check("only the starter gives more time", r.code === "forbidden", r);
r = await anil("POST", `${at}/more-time`);
check("15 more minutes", r.data.lunch.status === "open" && r.data.lunch.closesAt >= L.closesAt + 15 * 60_000, r);

// ---------- Ordering ----------
const order = (who, body = {}) => who("POST", `${at}/order`, { addressId, ...body });
r = await order(bhanu);
check("only the starter orders", r.code === "forbidden", r);
r = await order(anil, { addressId: "nope" });
check("a wrong address is refused", r.code === "bad_address", r);
r = await order(anil, { expectedTotal: 1 });
check("a changed price is refused", r.code === "price_changed", r);
const total = (await anil("GET", `${at}?addressId=${addressId}`)).data.lunch.bill.total;
const both = await Promise.all([order(anil, { expectedTotal: total, note: "Reception" }), order(anil, { expectedTotal: total })]);
const placed = both.find((x) => x.status === 201 && x.data.lunch.order);
check("ordering twice at once makes one order", !!placed && (await anil("GET", "/api/orders")).data.orders.length === 1, both);
const id = placed.data.lunch.order.id;
const o = (await anil("GET", `/api/orders/${id}`)).data.order;
check("one cash order with everybody's dishes", o.total === total && !o.paid && o.shop.name === "Office Kitchen" && o.lines.find((l) => l.productId === curd).qty === 2 && o.lines.find((l) => l.productId === meals).qty === 2, o);
check("the parts add up to the bill", o.lunch.people.length === 3 && o.lunch.people.reduce((n, p) => n + p.pay, 0) === total, o.lunch);
const mine = o.lunch.people.find((p) => p.name === "Bhanu");
check("each person's part is their dishes plus an equal share", mine.items[0].name === "Full meals" && Math.abs(mine.pay - 125 - (total - o.subtotal) / 3) < 1, mine);
r = await bhanu("GET", at);
check("a person sees their part and the status, not the order", r.data.lunch.order.pay === mine.pay && r.data.lunch.order.id === null && r.data.lunch.order.total === null && r.data.lunch.status === "ordered", r);
r = await bhanu("GET", "/api/me/notifications");
check("and gets a message with it", r.data.notifications?.[0]?.body.includes(`₹${mine.pay}`), r);
r = await cook("GET", `/api/owner/orders/${id}`);
check("the restaurant sees the name for each box", r.data.order.lunch.people.some((p) => p.name === "Eswar" && p.items[0].name === "Curd rice"), r);
r = await pick(bhanu, { [curd]: 1 });
check("after ordering nobody can change", r.code === "lunch_ordered", r);
r = await anil("POST", `${at}/cancel`);
check("or call it off", r.code === "lunch_ordered", r);
r = await order(anil);
check("ordering later again is refused", r.code === "lunch_ordered", r);

// ---------- Calling off ----------
r = await start(anil, { minutes: 15 });
const second = r.data.lunch.code;
check("a new lunch can start after the last one", second !== L.code, r);
r = await anil("POST", `/api/lunch/${second}/order`, { addressId });
check("an empty lunch can't be ordered", r.code === "empty_cart", r);
r = await anil("POST", `/api/lunch/${second}/cancel`);
check("the starter calls it off", r.data.lunch.status === "cancelled", r);
r = await bhanu("PUT", `/api/lunch/${second}/picks`, { items: { [curd]: 1 } });
check("then nobody can pick", r.code === "lunch_cancelled", r);
r = await anil("POST", "/api/orders", { items: { [curd]: 1 }, addressId, payment: { kind: "cod" }, lunch: { code: "X", people: [] } });
check("a normal order can't pretend to be a lunch", r.status === 201 && !r.data.order.lunch, r);

console.log(`\nAll ${passed} checks passed.`);
process.exit(0);
