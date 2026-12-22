// End-to-end check of the Partner app's voice commands: what is understood, that nothing changes
// without a confirmation, and that an owner reaches only their own store.
// Start the app first, then: npm run test:voice [http://localhost:3000]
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
    const data = await res.json().catch(() => null);
    return { status: res.status, data, code: data?.error?.code };
  };
  call.use = (t) => (token = t);
  call.say = async (...texts) => (await call("POST", "/api/owner/voice", { texts })).data;
  call.run = (action, over = {}) => call("POST", "/api/owner/voice/run", { action, heard: "test", requestId: `t${Math.random()}`, ...over });
  call.item = async (name) => (await call("GET", `/api/owner/products?q=${encodeURIComponent(name)}&limit=200`)).data.items[0];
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

const [admin, main, cook, kirana, chemist, branch, shopper, anon] = Array.from({ length: 8 }, session);
admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
main.use((await main("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });

const make = (over) => admin("POST", "/api/admin/stores", { areaIds: ["vuyyuru-town"], openHour: 0, closeHour: 0, owner: { name: "Owner", phone: randomPhone("7") }, ...over });
async function login(who, made) {
  who.use((await who("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).data.token);
  who.use((await who("POST", "/api/owner/password", { current: made.password, next: "voice-1234" })).data.token);
}
const FSSAI = "10012345000123";
const shop = { homeAreaId: "vuyyuru-town", address: "Main Road, Vuyyuru", phone: "9848000001" };
const food = (await make({ ...shop, name: "Voice Restaurant", kind: "restaurant", licence: FSSAI })).data;
await admin("PATCH", `/api/admin/stores/${food.store.id}`, { checked: true });
await login(cook, food);
await login(kirana, (await make({ ...shop, name: "Voice Kirana", kind: "grocery", licence: FSSAI })).data);
await login(chemist, (await make({ ...shop, name: "Voice Medicals", kind: "medical", licence: "AP/06/20B/1234" })).data);
const used = (await admin("GET", "/api/admin/stores")).data.stores.flatMap((s) => s.areaIds ?? []);
await login(branch, (await make({ name: "Voice Branch", areaIds: ["kankipadu", "pamarru", "gudivada"].filter((a) => !used.includes(a)).slice(0, 1) })).data);

// ---------- Every example in the requirements: a restaurant ----------
let p = await cook.say("Add chicken biryani for ₹180.");
let a = p.choices[0].action;
check("add a dish: name, price, section and non-veg understood", p.kind === "confirm" && a.name === "Chicken biryani" && a.price === 180 && a.unit === "1 plate" && a.section === "Biryani & rice" && a.veg === false, p);
check("nothing is added before confirming", !(await cook.item("biryani")));
let r = await cook.run(a);
check("added after confirming", r.status === 200 && (await cook.item("biryani")).price === 180, r);
p = await cook.say("add dosa for forty rupees");
check("veg is asked, not guessed", p.choices[0].action.veg === null && p.choices[0].action.section === "Tiffins" && p.choices[0].action.price === 40, p);
r = await cook.run(p.choices[0].action);
check("and refused without an answer", r.code === "missing_field", r);
check("a refused command leaves no record", (await cook("GET", "/api/owner/voice")).data.log.length === 1);
await cook.run({ ...p.choices[0].action, veg: true });
p = await cook.say("Create a new category called beverages.");
check("new category", p.choices[0].action.type === "add-section" && p.choices[0].action.name === "Beverages", p);
r = await cook.run(p.choices[0].action);
check("it is on the owner's list", (await cook("GET", "/api/owner/products")).data.sections.includes("Beverages"), r);
check("but customers don't see an empty one", !(await anon("GET", `/api/shops/${food.store.id}`)).data.sections.includes("Beverages"));
check("the same category again is noticed", (await cook.say("add beverages category")).kind === "answer");
p = await cook.say("add lassi for 40 in beverages");
check("an item for that category", p.choices[0].action.section === "Beverages" && p.choices[0].action.name === "Lassi", p);
await cook.run({ ...p.choices[0].action, veg: true });
p = await cook.say("Update dosa price to ₹50.");
check("price change shows old and new", p.choices.length === 1 && !p.mustPick && p.choices[0].detail === "₹40 → ₹50", p);
check("price unchanged before confirming", (await cook.item("dosa")).price === 40);
r = await cook.run(p.choices[0].action);
check("price changed after confirming", (await cook.item("dosa")).price === 50 && r.data.undo.price === 40, r);
await cook.run(r.data.undo);
check("undo puts it back", (await cook.item("dosa")).price === 40);
await cook.run({ ...(await cook.say("add fried rice for 120")).choices[0].action, veg: true });
p = await cook.say("Mark fried rice as unavailable.");
check("mark unavailable", p.choices[0].action.type === "available" && p.choices[0].action.on === false, p);
await cook.run(p.choices[0].action);
check("sold out now", (await cook.item("fried rice")).available === false);
p = await cook.say("fried rice is available");
await cook.run(p.choices[0].action);
check("available again, still not counted", (await cook.item("fried rice")).available === true && !(await cook.item("fried rice")).counted, p);
p = await cook.say("add chicken biryani for 200");
check("an item on the list isn't added twice: its price is offered", p.choices.length === 1 && p.choices[0].action.type === "price" && p.choices[0].action.price === 200, p);
r = await cook.run({ type: "add-item", name: "chicken BIRYANI", unit: "1 plate", price: 200, section: "Meals", veg: false });
check("and refused when sent anyway", r.code === "exists", r);
p = await cook.say("update chiken biriyani price to 190");
check("spelling the phone gets wrong", p.choices[0].action.productId === (await cook.item("chicken biryani")).id, p);
p = await cook.say("change dosa price to 250");
check("a big jump is pointed out", /big change/.test(p.choices[0].warning), p);
p = await cook.say("blah blah nothing", "mark dosa as sold out");
check("the phone's second guess is used when the first makes no sense", p.kind === "confirm" && p.heard === "mark dosa as sold out", p);
check("an unknown item is said", (await cook.say("update pizza price to 90")).kind === "unknown");
check("delete is not done by voice", (await cook.say("delete dosa")).choices[0].action.type === "available");

// ---------- A grocery shop ----------
p = await kirana.say("Add 1 litre milk for ₹60.");
a = p.choices[0].action;
check("add 1 litre milk for ₹60", a.name === "Milk" && a.unit === "1 L" && a.price === 60 && a.stock === null, p);
await kirana.run({ ...a, section: "Household", stock: 10 });
p = await kirana.say("Add 5 kg rice for ₹300.");
a = p.choices[0].action;
check("add 5 kg rice for ₹300", a.name === "Rice" && a.unit === "5 kg" && a.price === 300 && a.section === "Rice & atta", p);
await kirana.run({ ...a, stock: 4 });
await kirana.run({ type: "add-item", name: "Tomato", unit: "500 g", price: 15, section: "Household", stock: 5 });
await kirana.run({ type: "add-item", name: "Eggs", unit: "6 pcs", price: 42, section: "Household", stock: 12 });
p = await kirana.say("Update tomato price to ₹40 per kg.");
check("₹40 per kg is ₹20 for a 500 g pack", p.choices[0].action.price === 20, p);
p = await kirana.say("Mark eggs as out of stock.");
r = await kirana.run(p.choices[0].action);
check("eggs out of stock", (await kirana.item("eggs")).stock === 0, r);
await kirana.run(r.data.undo);
check("undo brings the count back", (await kirana.item("eggs")).stock === 12);
p = await kirana.say("add 20 tomatoes");
check("20 more tomatoes", p.choices[0].detail === "5 → 25", p);
const requestId = `once${Math.random()}`;
await kirana.run(p.choices[0].action, { requestId });
r = await kirana.run(p.choices[0].action, { requestId });
check("the same confirmation twice adds once", r.status === 200 && (await kirana.item("tomato")).stock === 25, r);
p = await kirana.say("add 10 kg tomato to stock");
check("10 kg is 20 packs of 500 g", p.choices[0].action.add === 20, p);
p = await kirana.say("tomato 30");
check("price or stock is asked when not said", p.mustPick && p.choices.map((x) => x.action.type).sort().join() === "price,stock-set", p);
await kirana.run({ type: "add-item", name: "Milk", unit: "500 ml", price: 32, section: "Household", stock: 10 });
p = await kirana.say("milk price 35");
check("two sizes: the owner picks", p.mustPick && p.choices.length === 2, p);
p = await kirana.say("500 ml milk price 35");
check("the size settles it", !p.mustPick && p.choices.length === 1 && p.choices[0].detail === "₹32 → ₹35", p);
p = await kirana.say("add 1 litre milk for 65");
check("the same item and size becomes a price change", p.choices[0].action.type === "price" && p.choices[0].detail === "₹60 → ₹65", p);
p = await kirana.say("టమాటా స్టాక్ 50");
check("simple Telugu works", p.choices[0].action.type === "stock-set" && p.choices[0].action.qty === 50, p);
check("low stock", (await kirana.say("what is running low")).items.some((x) => x.name === "Rice"));
p = await chemist.say("add cough syrup for 85");
check("a medical shop is asked about prescriptions", p.choices[0].action.rx === null, p);
r = await chemist.run({ ...p.choices[0].action, unit: "100 ml", section: "Everyday health", stock: 5, rx: false });
check("and the item still waits for approval", (await chemist.item("cough")).pending === true && /approves/.test(r.data.say), r);

// ---------- Orders ----------
const dish = await cook.item("chicken biryani");
const phone = randomPhone("8");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
const order = async (items) => (await shopper("POST", "/api/orders", { items, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", areaId: "vuyyuru-town", payment: { kind: "cod" } })).data.order;
check("no orders yet", /No orders/.test((await cook.say("show today's restaurant orders")).say) && (await cook.say("accept the latest order")).kind === "answer");
const orders = [];
for (let i = 1; i <= 4; i++) {
  orders.push(await order({ [dish.id]: i }));
  await new Promise((done) => setTimeout(done, 5));
}
check("four orders placed", orders.every((x) => x?.id), orders);
const statusOf = async (x) => (await cook("GET", `/api/owner/orders/${x.id}`)).data.order.storeStatus;
p = await cook.say("How many orders did I receive today?");
check("how many orders today", /4 orders today/.test(p.say) && p.orders.length === 4, p.say);
p = await cook.say("Accept the latest order.");
check("the latest order", p.choices[0].action.orderIds.join() === orders[3].id && (await statusOf(orders[3])) === "new", p);
await cook.run(p.choices[0].action);
check("accepted", (await statusOf(orders[3])) === "accepted");
p = await cook.say("accept order");
check("which order is asked", p.mustPick && p.choices.length === 3, p);
p = await cook.say("latest order is ready");
await cook.run(p.choices[0].action);
check("ready for pickup", (await statusOf(orders[3])) === "packed");
p = await cook.say(`reject order ${orders[0].id.replace(/\D/g, "").split("").join(" ")} because chicken is finished`);
check("reject by number, with the reason", p.choices[0].action.orderId === orders[0].id && p.choices[0].action.reason === "Chicken is finished", p);
r = await cook.run({ ...p.choices[0].action, reason: "" });
check("a rejection needs a reason", r.code === "missing_field", r);
await cook.run(p.choices[0].action);
check("rejected", (await statusOf(orders[0])) === "cancelled");
p = await cook.say("accept all orders");
await cook.run(p.choices[0].action);
check("accept all", (await statusOf(orders[1])) === "accepted" && (await statusOf(orders[2])) === "accepted", p);
p = await cook.say("Show today's sales.");
check("today's sales", p.lines.some((l) => l.k === "Orders" && l.v === "3"), p);
check("best selling", /Chicken biryani/.test((await cook.say("best selling items")).say));

// ---------- Only their own store ----------
check("a login is needed", (await anon("POST", "/api/owner/voice", { text: "tomato 5" })).status === 401 && (await anon("POST", "/api/owner/voice/run", {})).status === 401);
r = await kirana.run({ type: "price", productId: dish.id, price: 1 });
check("not another shop's price", r.status === 404, r);
r = await kirana.run({ type: "stock-add", productId: dish.id, add: 5 });
check("nor its stock", r.status === 404, r);
r = await kirana.run({ type: "reject", orderId: orders[1].id, reason: "x" });
check("nor its orders", r.status === 404, r);
r = await kirana.run({ type: "accept", orderIds: [orders[1].id] });
check("nor accept them", r.status === 404, r);
check("nor see them", !(await kirana.say(`show order ${orders[1].id.replace(/\D/g, "")}`)).orders);
check("unknown actions refused", (await kirana.run({ type: "drop-everything" })).code === "bad_action");
const cookLog = (await cook("GET", "/api/owner/voice")).data.log;
const kiranaLog = (await kirana("GET", "/api/owner/voice")).data.log;
check("each store has its own record of what voice changed", cookLog.length > 5 && kiranaLog.length > 5 && !kiranaLog.some((e) => /dosa|Order/.test(e.say)), kiranaLog);
check("with who, when, the words and the change", cookLog.every((e) => e.by && e.at && e.heard && e.action.type && e.say), cookLog[0]);

// ---------- Pakkinti Basket's own stores ----------
p = await main.say("add 1 litre milk for 60");
check("the main store sees milk it has, and must choose", p.kind === "confirm" && p.mustPick && p.categories.length > 3 && p.choices[0].action.category === "dairy-breakfast", p.choices);
p = await main.say("Mark eggs as out of stock");
check("main store: eggs", p.choices.every((x) => /egg/i.test(x.title)), p.choices);
r = await branch.run({ type: "stock-set", productId: p.choices[0].action.productId, qty: 7 });
check("a branch sets its own stock", r.status === 200, r);
r = await branch.say("close the store");
await branch.run(r.choices[0].action);
check("a branch closes itself", (await branch("GET", "/api/owner/home")).data.store.open === false && (await main("GET", "/api/owner/home")).data.store.open === true);
p = await branch.say("eggs price 77");
r = await branch.run(p.choices[0].action);
const eggId = p.choices[0].action.productId;
const priceIn = async (o) => (await o("GET", "/api/owner/products?q=egg&limit=200")).data.items.find((x) => x.id === eggId)?.price;
check("a branch sets its own price, and only its own", r.status === 200 && (await priceIn(branch)) === 77 && (await priceIn(main)) !== 77, r);
p = await branch.say("create a category called toys");
check("categories of the shared list stay with the admin", p.kind === "answer" && (await branch.run({ type: "add-section", name: "Toys" })).status === 404, p);

console.log(`\nAll ${passed} checks passed.`);
