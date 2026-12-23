// End-to-end check of daily deliveries and tiffins. Start a fresh app with KART_RESET_KEY=test,
// then: npm run test:repeats [http://localhost:3000]
// Uses the demo logins, so run it on a computer without ADMIN_PASSWORD set.
const BASE = process.argv[2] ?? process.env.KART_API ?? "http://localhost:3000";
let passed = 0;

function session() {
  let token = "";
  const call = async (method, path, body) => {
    const res = await fetch(BASE + path, {
      method,
      headers: { "content-type": "application/json", "x-reset-key": process.env.KART_RESET_KEY ?? "test", ...(token ? { authorization: `Bearer ${token}` } : {}) },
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
const addDays = (date, n) => new Date(Date.parse(date) + n * 86400_000).toISOString().slice(0, 10);
const ist = (date, hour) => Date.parse(date) - 5.5 * 3600_000 + hour * 3600_000;

const admin = session();
const main = session();
const cook = session();
const rider = session();
const anon = session();
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
main.use((await main("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 6, closeHour: 1, forceClosed: true, lateFee: 15, autoSurge: false, surgeOn: true });
const run = async (date, hour) => {
  const r = await anon("GET", `/api/cron/repeats?now=${ist(date, hour)}`);
  if (r.status !== 200) check("the job runs (is KART_RESET_KEY=test set for the app?)", false, r);
  return r.data;
};
const stock = (id, qty) => main("POST", "/api/owner/stock", { items: [{ productId: id, qty }] });
const stockOf = async (id) => (await main("GET", `/api/owner/products/${id}`)).data?.product?.stock ?? (await main("GET", "/api/owner/products?limit=200")).data.items.find((p) => p.id === id)?.stock;

const address = { label: "Home", name: "Test Customer", phone: "9848012345", line1: "1-2", area: "Main Road", city: "Vuyyuru", pincode: "521165" };
async function customer() {
  const c = session();
  const phone = randomPhone("8");
  const otp = (await c("POST", "/api/auth/send-otp", { phone })).data;
  c.use((await c("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
  return c;
}
const shopper = await customer();
const other = await customer();

// ---------- Starting one ----------
let r = await anon("GET", "/api/repeats/options?areaId=vuyyuru-town");
check("options: times, first day and milk, eggs, bananas", r.data.windows[0] === "6 – 7 AM" && r.data.firstDay && ["egg", "milk", "banana"].every((w) => r.data.daily.some((p) => p.name.toLowerCase().includes(w))), r.data);
const F = r.data.firstDay;
const eve = addDays(F, -1);
const pick = (w) => r.data.daily.find((p) => p.name.toLowerCase().includes(w));
const [egg, milk] = [pick("egg"), pick("milk")];
const items = { [egg.id]: 1, [milk.id]: 2 };
const body = { items, window: "6 – 7 AM", address, areaId: "vuyyuru-town" };
check("login needed", (await anon("POST", "/api/me/repeats", body)).status === 401);
r = await shopper("POST", "/api/me/repeats/quote", body);
const day = r.data.bill;
check("one day's bill: no closed store, late or rain fee", day.subtotal === egg.price + 2 * milk.price && !day.fees.some((f) => /late|rain|busy/i.test(f.label)) && day.total === day.subtotal + day.delivery + day.fees.reduce((n, f) => n + f.amount, 0), r);
check("a changed price is refused", (await shopper("POST", "/api/me/repeats", { ...body, expectedTotal: 1 })).code === "price_changed");
check("a day that is too soon is refused", (await shopper("POST", "/api/me/repeats", { ...body, from: eve })).code === "too_late");
check("an unknown time is refused", (await shopper("POST", "/api/me/repeats", { ...body, window: "3 AM" })).code === "bad_window");
check("a tiffin time is not for milk", (await shopper("POST", "/api/me/repeats", { ...body, window: "12 – 2 PM" })).code === "bad_window");
check("no weekday is refused", (await shopper("POST", "/api/me/repeats", { ...body, weekdays: [] })).status === 400);
check("an address we don't deliver to is refused", (await shopper("POST", "/api/me/repeats", { ...body, areaId: "", address: { ...address, pincode: "500001", city: "Hyderabad" } })).code === "not_serviceable");
await stock(egg.id, 0);
await stock(milk.id, 50);
r = await shopper("POST", "/api/me/repeats", { ...body, note: "Leave at the gate", expectedTotal: day.total });
check("started, though eggs are sold out right now", r.status === 201 && r.data.repeat.days[0].date === F && r.data.repeat.days[0].state === "planned", r);
const id = r.data.repeat.id;
const plan = async (who = shopper, x = id) => (await who("GET", "/api/me/repeats")).data.repeats.find((p) => p.id === x);
const dayOf = async (date, who = shopper, x = id) => (await plan(who, x)).days.find((d) => d.date === date);
const ordersOf = async (who = shopper) => (await who("GET", "/api/orders")).data.orders;
check("nothing is ordered or charged yet", !(await ordersOf()).length);
check("nobody else can change it", (await other("PATCH", `/api/me/repeats/${id}`, { pause: null })).status === 404);
check("nor see it", !(await other("GET", "/api/me/repeats")).data.repeats.length);

// ---------- Making the order, sold out items ----------
r = await run(eve, 19.5);
check("nothing is made before 8 PM", r.made === 0 && !(await ordersOf()).length, r);
r = await run(eve, 20.2);
check("sold out at 8 PM: it waits for the store", r.made === 0 && (await dayOf(F)).state === "planned", r);
await stock(egg.id, 20);
const milkBefore = await stockOf(milk.id);
r = await run(eve, 20.5);
check("made once the stock is there", r.made === 1, r);
let o = (await ordersOf())[0];
check("an ordinary order, paid at the door, for that morning", o.paymentKind === "cod" && !o.paid && o.slot.date === F && o.slot.window === "6 – 7 AM" && o.total === day.total && o.note === "Leave at the gate" && o.contact.phone === "9848012345", o);
check("stock was taken", (await stockOf(milk.id)) === milkBefore - 2);
await Promise.all([run(eve, 21), run(eve, 21), run(eve, 22.5), run(F, 4.9)]);
check("four more rounds, some at once, make no second order", (await ordersOf()).length === 1);
r = await shopper("GET", "/api/notifications");
if (r.status !== 200) r = await shopper("GET", "/api/me/notifications");
let notes = r.data.notifications ?? r.data.items;
check("the customer is told once what comes and what to pay", notes.filter((n) => n.orderId === o.id).length === 1 && notes[0].body.includes(`₹${day.total}`), notes);
r = await main("GET", "/api/owner/orders?status=open");
check("the store sees the order", r.data.orders.some((x) => x.id === o.id));

// ---------- Skipping ----------
const F1 = addDays(F, 1), F2 = addDays(F, 2), F3 = addDays(F, 3), F4 = addDays(F, 4), F5 = addDays(F, 5);
await shopper("PUT", `/api/me/repeats/${id}/days/${F}`, { skip: true });
check("skipping a day whose order is made cancels that order", (await ordersOf())[0].cancelledAt && (await dayOf(F)).state === "cancelled");
check("and its stock goes back", (await stockOf(milk.id)) === milkBefore);
await run(eve, 22.5);
check("it is not made again", (await ordersOf()).length === 1);
r = await shopper("PUT", `/api/me/repeats/${id}/days/${F1}`, { skip: true });
check("a later day is skipped", r.data.repeat.days.find((d) => d.date === F1).state === "skipped", r);
r = await run(F, 22.5);
check("a skipped day makes no order", r.made === 0 && (await ordersOf()).length === 1, r);
await shopper("PUT", `/api/me/repeats/${id}/days/${F1}`, { skip: false });
check("a skip can be taken back", (await dayOf(F1)).state === "planned");

// ---------- Part sold out, and all sold out ----------
await stock(egg.id, 0);
r = await run(F, 22.1);
o = (await ordersOf())[0];
check("after 10 PM what is there is sent, and only that is charged", r.made === 1 && o.slot.date === F1 && o.lines.length === 1 && o.lines[0].productId === milk.id && o.subtotal === 2 * milk.price, o);
await stock(milk.id, 0);
r = await run(F1, 22.1);
check("all sold out: no order, no charge, and the reason is shown", r.made === 0 && (await dayOf(F2)).state === "missed" && /not available/.test((await dayOf(F2)).why) && (await ordersOf()).length === 2, await dayOf(F2));
await stock(milk.id, 50);
await stock(egg.id, 50);

// ---------- Pausing, changing ----------
r = await shopper("PATCH", `/api/me/repeats/${id}`, { pause: { from: F3, until: F4 } });
check("paused for a day", r.data.repeat.days.find((d) => d.date === F3).state === "paused" && r.data.repeat.days.find((d) => d.date === F4).state === "planned", r);
r = await run(F2, 22.1);
check("a paused day makes no order", r.made === 0, r);
r = await run(F3, 21);
check("it starts again by itself", r.made === 1, r);
r = await shopper("PATCH", `/api/me/repeats/${id}`, { items: { [milk.id]: 1 }, window: "7 – 9 AM" });
check("items and time changed", r.data.repeat.lines.length === 1 && r.data.repeat.window === "7 – 9 AM", r);

// ---------- Stores: the coming days, and a day off ----------
r = await main("GET", "/api/owner/coming");
let c = r.data.days.find((d) => d.date === F5);
check("the store sees how much is needed and for whom", c.windows[0].deliveries === 1 && c.windows[0].items[0].qty === 1 && c.windows[0].customers[0].phone === "9848012345", r.data);
r = await admin("GET", "/api/admin/coming");
check("so does the admin", r.data.stores[0].plans === 1 && r.data.days.length === 8, r);
r = await main("PUT", `/api/owner/coming/${F5}`, { off: true });
check("the store takes a day off", r.data.days.find((d) => d.date === F5).off && !r.data.days.find((d) => d.date === F5).windows.length, r);
check("the customer sees that", (await dayOf(F5)).state === "off");
r = await run(F4, 20.2);
check("no order and no charge on a day off", r.made === 0 && (await dayOf(F5)).state === "missed", r);
check("too late to take today off", (await main("PUT", `/api/owner/coming/${addDays(eve, -1)}`, { off: true })).code === "bad_date");

// ---------- The tiffin ----------
const made = (await admin("POST", "/api/admin/stores", { name: "Amma Tiffins", kind: "restaurant", phone: "9848000001", areaIds: ["vuyyuru-town"], homeAreaId: "vuyyuru-town", openHour: 7, closeHour: 22, address: "Bus Stand Road", licence: "10012345000123", owner: { name: "Owner", phone: randomPhone("7") } })).data;
const shop = made.store.id;
cook.use((await cook("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).data.token);
cook.use((await cook("POST", "/api/owner/password", { current: made.password, next: "amma-1234" })).data.token);
const meals = (await cook("POST", "/api/owner/products", { name: "Veg meals", section: "Meals", unit: "1 box", price: 90, veg: true, available: true, tiffin: ["lunch"] })).data.product;
const dosa = (await cook("POST", "/api/owner/products", { name: "Dosa", section: "Tiffins", unit: "2 pcs", price: 40, veg: true, available: true })).data.product;
check("a restaurant ticks a dish as tiffin", meals.tiffin?.[0] === "lunch", meals);
await admin("PATCH", `/api/admin/stores/${shop}`, { checked: true });
r = await anon("GET", "/api/repeats/options?areaId=vuyyuru-town");
check("customers see the tiffin", r.data.tiffins[0]?.shop.id === shop && r.data.tiffins[0].items.map((p) => p.id).join() === String(meals.id), r.data.tiffins);
const tiffin = { items: { [meals.id]: 1 }, window: "12 – 2 PM", address, areaId: "vuyyuru-town", until: F4 };
check("a dish that isn't a tiffin is refused", (await other("POST", "/api/me/repeats", { ...tiffin, items: { [dosa.id]: 1 } })).code === "not_a_tiffin");
check("lunch dishes don't come at dinner", (await other("POST", "/api/me/repeats", { ...tiffin, window: "7 – 9 PM" })).code === "not_a_tiffin");
check("not with milk in one", (await other("POST", "/api/me/repeats", { ...tiffin, items: { [meals.id]: 1, [milk.id]: 1 } })).code === "one_shop");
r = await other("POST", "/api/me/repeats", tiffin);
check("monthly tiffin started", r.status === 201 && r.data.repeat.shop.name === "Amma Tiffins" && r.data.repeat.kind === "tiffin", r);
const t = r.data.repeat.id;
await cook("PATCH", `/api/owner/products/${meals.id}`, { available: false });
await cook("PATCH", "/api/owner/settings", { forceClosed: true });
r = await run(eve, 21);
const lunch = (await ordersOf(other))[0];
check("tonight's closing and sold-out switch don't stop tomorrow's lunch", lunch?.slot.window === "12 – 2 PM" && lunch.paymentKind === "cod" && lunch.shop.id === shop && lunch.total === 90 + 25 + 4, lunch ?? r);
check("the switch stays off", (await cook("GET", "/api/owner/products?q=meals")).data.items[0].available === false);
r = await cook("GET", "/api/owner/coming");
check("the restaurant sees the coming lunches", r.data.days.find((d) => d.date === F1).windows[0].items[0].qty === 1 && r.data.days.find((d) => d.date === F1).windows[0].items[0].stock === null, r.data);
check("the main store doesn't", !(await main("GET", "/api/owner/coming")).data.days.some((d) => d.windows.some((w) => w.window === "12 – 2 PM")));

// ---------- Riders ----------
const rd = (await admin("POST", "/api/admin/riders", { name: "Test Rider", phone: randomPhone("6"), pin: "4321" })).data.rider;
rider.use((await rider("POST", "/api/rider/login", { riderId: rd.id, pin: "4321" })).data.token);
await rider("PATCH", "/api/rider/me", { online: true });
r = await rider("GET", "/api/rider/coming");
check("riders see how many come where, without names or phones", r.data.days.find((d) => d.date === F1).windows.some((w) => w.window === "12 – 2 PM" && w.areas[0].deliveries === 1) && !/customers|9848012345/.test(JSON.stringify(r.data)), r.data);
const act = (what, b) => rider("POST", `/api/rider/orders/${lunch.id}/${what}`, b);
await cook("POST", `/api/owner/orders/${lunch.id}/status`, { status: "accepted" });
await act("accept");
await cook("POST", `/api/owner/orders/${lunch.id}/status`, { status: "packed" });
await act("pickup");
r = await act("fail", { reason: "Nobody home" });
check("nobody is home", r.data.order?.stage === "failed", r);
r = await run(F, 21);
let p = await plan(other, t);
check("then no more food is cooked until the customer says so", r.made <= 1 && p.pause?.why && p.days.find((d) => d.date === F1).state === "missed", p);
await other("PATCH", `/api/me/repeats/${t}`, { pause: null });
await run(F1, 21);
check("and it goes on after that", (await dayOf(F2, other, t)).state === "ordered", await plan(other, t));
await cook("PATCH", `/api/owner/products/${meals.id}`, { tiffin: [] });
r = await run(F2, 22.1);
check("a dish that is no longer a tiffin is not sent", (await dayOf(F3, other, t)).state === "missed", await dayOf(F3, other, t));
await cook("PATCH", `/api/owner/products/${meals.id}`, { tiffin: ["lunch"] });
await run(F4, 22.1);
check("nothing after the last day", !(await ordersOf(other)).some((x) => x.slot.date > F4));

// ---------- Late rounds ----------
r = (await other("POST", "/api/me/repeats", { ...body, items: { [milk.id]: 1 }, window: "5 – 7 PM", from: F3 })).data.repeat;
await run(F3, 10);
check("a missed evening is made up in the morning", (await dayOf(F3, other, r.id)).state === "ordered");
await run(F4, 18);
check("too late: no order, and we say sorry", /could not make/.test((await dayOf(F4, other, r.id)).why ?? ""), await dayOf(F4, other, r.id));

// ---------- Stopping ----------
await other("DELETE", `/api/me/repeats/${r.id}`);
await shopper("DELETE", `/api/me/repeats/${id}`);
check("stopped ones are gone", !(await shopper("GET", "/api/me/repeats")).data.repeats.length);
r = await run(F5, 21);
check("and make no orders", r.made === 0, r);
check("the usual job can be called by anyone, now and then", (await fetch(`${BASE}/api/cron/repeats`)).status === 200);

await admin("PATCH", "/api/admin/settings", { forceClosed: false, surgeOn: false });
await admin("PATCH", `/api/admin/stores/${shop}`, { active: false });
await admin("PATCH", `/api/admin/riders/${rd.id}`, { active: false });
console.log(`\nAll ${passed} checks passed.`);
