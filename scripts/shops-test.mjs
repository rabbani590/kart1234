// End-to-end check of local shops: the admin creates them, owners fill them, customers pick one
// and order from it. Start the app first, then: npm run test:shops [http://localhost:3000]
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
const FSSAI = "10012345000123";

const admin = session();
const main = session();
const cook = session(); // restaurant owner
const chemist = session(); // medical shop owner
const shopper = session();
const rider = session();
const anon = session();

admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
main.use((await main("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
// Pakkinti Basket itself closed: local shops keep their own hours.
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: true, lateFee: 0, autoSurge: false, surgeOn: false });
for (const s of (await admin("GET", "/api/admin/stores")).data.shops) if (s.active) await admin("PATCH", `/api/admin/stores/${s.id}`, { active: false });
const before = (await admin("GET", "/api/admin/stores")).data;

// ---------- Admin creates shops ----------
const make = (over) => admin("POST", "/api/admin/stores", { areaIds: ["vuyyuru-town", "pamarru"], homeAreaId: "vuyyuru-town", openHour: 0, closeHour: 0, owner: { name: "Owner", phone: randomPhone("7") }, ...over });
let r = await make({ name: "X", kind: "spaceship" });
check("unknown shop type refused", r.code === "bad_kind", r);
r = await make({ name: "X", kind: "restaurant", homeAreaId: "" });
check("a shop needs the area it is in", r.code === "unknown_area", r);
r = await make({ name: "X", kind: "restaurant", licence: "123" });
check("an FSSAI number has 14 digits", r.code === "bad_licence", r);

r = await make({ name: "Ruchi Restaurant", kind: "restaurant", phone: "9848000001" });
check("admin creates a restaurant", r.status === 201 && r.data.store.kind === "restaurant", r);
const food = r.data;
r = await make({ name: "Sai Medicals", kind: "medical", phone: "9848000002", address: "Main Road, Vuyyuru", licence: "AP/06/20B/1234" });
check("admin creates a medical shop in the same areas", r.status === 201, r);
const med = r.data;

r = (await admin("GET", "/api/admin/stores")).data;
check("shops are listed apart from the branches", r.shops.some((s) => s.id === food.store.id) && !r.stores.some((s) => s.id === food.store.id), r);
check("shops take no area from Pakkinti Basket", JSON.stringify(r.areas) === JSON.stringify(before.areas));
check("admin sees what is missing", r.shops.find((s) => s.id === food.store.id).problems.length === 3, r.shops);
r = await anon("GET", "/api/shops?areaId=vuyyuru-town");
check("unfinished shops are hidden from customers", !r.data.shops.length && !r.data.kinds.length, r);
check("and can't be opened", (await anon("GET", `/api/shops/${food.store.id}`)).status === 404);

// ---------- Owners fill their shop ----------
async function login(who, made, password) {
  const phone = made.store.owner.phone;
  who.use((await who("POST", "/api/owner/login", { phone, password: made.password })).data.token);
  const r = await who("POST", "/api/owner/password", { current: made.password, next: password });
  who.use(r.data.token);
  return r;
}
r = await login(cook, food, "ruchi-123");
check("login says what kind of shop it is", r.data.store.kind === "restaurant", r);
check("me does too", (await cook("GET", "/api/owner/me")).data.store.kind === "restaurant");
check("the main store has no kind", !("kind" in (await main("GET", "/api/owner/me")).data.store));
await login(chemist, med, "saimed-123");

const biryani = { name: "Chicken biryani", section: "Biryani & rice", unit: "1 plate", price: 180, veg: false, available: true };
r = await cook("POST", "/api/owner/products", { ...biryani, veg: undefined });
check("a restaurant item needs veg or non-veg", r.code === "missing_field", r);
r = await cook("POST", "/api/owner/products", { ...biryani, mrp: 100 });
check("price over MRP refused", r.code === "price_over_mrp", r);
r = await cook("POST", "/api/owner/products", biryani);
check("restaurant owner adds a dish that isn't counted", r.status === 201 && r.data.product.available && !r.data.product.counted && r.data.product.mrp === 180, r);
const dish = r.data.product;
check("its id says which shop it is", Math.floor(dish.id / 1e6) === Number(food.store.id.slice(2)), dish);
r = await cook("POST", "/api/owner/products", biryani);
check("the same dish twice refused", r.code === "exists", r);
const curd = (await cook("POST", "/api/owner/products", { name: "Curd rice", section: "Meals", unit: "1 plate", price: 60, veg: true, available: true })).data.product;

r = await chemist("POST", "/api/owner/products", { name: "Cotton roll", section: "First aid", unit: "100 g", price: 45, mrp: 50, stock: 10 });
check("a medical item needs the prescription answer", r.code === "missing_field", r);
r = await chemist("POST", "/api/owner/products", { name: "Cotton roll", section: "First aid", unit: "100 g", price: 45, mrp: 50, stock: 10, rx: false });
check("medical shop owner adds a counted item", r.data.product?.stock === 10 && r.data.product.counted, r);
const cotton = r.data.product;
const rx = (await chemist("POST", "/api/owner/products", { name: "Amoxicillin 500", section: "Prescription medicines", unit: "10 capsules", price: 90, stock: 20, rx: true })).data.product;

r = await cook("PATCH", `/api/owner/products/${dish.id}`, { price: 200 });
check("owner changes a price, and the MRP follows", r.data.product?.price === 200 && r.data.product.mrp === 200, r);
r = await cook("PATCH", `/api/owner/products/${cotton.id}`, { price: 1 });
check("not another shop's item", r.status === 404, r);
r = await cook("PATCH", "/api/owner/products/1", { price: 1 });
check("nor Pakkinti Basket's", r.status === 404, r);
check("a shop's owner can't delete for branches", (await main("DELETE", "/api/owner/products/1")).code === "admin_only");
r = await cook("GET", "/api/owner/products");
check("owner lists only their items, by section", r.data.total === 2 && r.data.sections.length === 2 && r.data.kind.id === "restaurant", r);
r = await chemist("POST", "/api/owner/stock", { items: [{ productId: cotton.id, add: 5 }] });
check("stock count works for shop items", r.data.stock?.[0].stock === 15, r);
r = await chemist("POST", "/api/owner/stock", { items: [{ productId: dish.id, qty: 5 }] });
check("not for another shop's", r.status === 404, r);
r = await cook("GET", "/api/owner/ready-list?q=rice");
check("ready list to copy from, without made-up prices", r.data.items.length > 0 && !("price" in r.data.items[0]), r);
check("khata stays with Pakkinti Basket", (await cook("GET", "/api/owner/khata")).code === "admin_only");

r = await cook("GET", "/api/owner/settings");
check("owner sees what is missing", r.data.shop.problems.length === 2, r.data.shop);
r = await cook("PATCH", "/api/owner/settings", { areaIds: [] });
check("delivery areas are the admin's", r.code === "admin_only", r);
r = await cook("PATCH", "/api/owner/settings", { lat: 17.385, lng: 78.4867 });
check("a map point far from the shop's area refused", r.code === "bad_location", r);
r = await cook("PATCH", "/api/owner/settings", { lat: 16.3712, lng: 80.8461 });
check("owner sets where the shop is", r.data.shop?.lat === 16.3712 && r.data.shop.lng === 80.8461, r);
r = await cook("PATCH", "/api/owner/settings", { address: "Bus Stand Road, Vuyyuru", licence: "1001 2345 0001 23", prepMinutes: 30 });
check("owner fills in address and licence", r.data.shop?.licence === FSSAI && r.data.store.open, r);
check("the licence waits for the admin's check", r.data.shop.problems.length === 1 && !r.data.shop.checked, r.data.shop);
r = await cook("PATCH", "/api/owner/settings", { checked: true });
check("an owner can't check their own licence", r.code === "admin_only", r);
check("still hidden from customers", !(await anon("GET", "/api/shops?areaId=vuyyuru-town")).data.shops.length);
r = await admin("PATCH", `/api/admin/stores/${food.store.id}`, { checked: true });
check("admin checks it", r.data.store?.checked === true, r);

r = await admin("PATCH", `/api/admin/stores/${med.store.id}`, { checked: true });
r = (await chemist("GET", "/api/owner/settings")).data.shop;
check("a medical shop needs its pharmacist and approved items", r.problems.length === 2, r);
await chemist("PATCH", "/api/owner/settings", { pharmacist: "K. Lakshmi, AP-12345" });
await admin("PATCH", `/api/admin/stores/${med.store.id}`, { checked: true });
r = await chemist("PATCH", `/api/owner/products/${cotton.id}`, { approved: true });
check("an owner can't approve items", r.code === "admin_only", r);
r = await admin("PATCH", `/api/admin/stores/${med.store.id}/items/${cotton.id}`, { approved: true });
check("admin approves an item", r.data.product?.pending === false, r);
r = await chemist("PATCH", `/api/owner/products/${cotton.id}`, { price: 44 });
check("a new price needs no new approval", r.data.product.pending === false, r);
const gauze = (await chemist("POST", "/api/owner/products", { name: "Gauze", section: "First aid", unit: "1 pack", price: 20, stock: 5, rx: false })).data.product;

// ---------- Customers pick a shop ----------
r = await anon("GET", "/api/shops?areaId=vuyyuru-town");
check("customers see the shops and types near them", r.data.shops.length === 2 && r.data.kinds.map((k) => k.id).join() === "restaurant,medical", r.data);
const card = r.data.shops.find((s) => s.id === food.store.id);
check("with licence, address, phone and time", card.licence === FSSAI && card.licenceName === "FSSAI number" && card.address && card.phone && card.etaMinutes >= 40, card);
check("nothing private in the list", !/passHash|owner/.test(JSON.stringify(r.data)));
check("open though Pakkinti Basket itself is closed", card.open === true);
check("by type", (await anon("GET", "/api/shops?areaId=vuyyuru-town&kind=medical")).data.shops.every((s) => s.kind === "medical"));
check("by item name", (await anon("GET", "/api/shops?areaId=vuyyuru-town&q=biryani")).data.shops.map((s) => s.id).join() === food.store.id);
check("none where they don't deliver", !(await anon("GET", "/api/shops?areaId=kankipadu")).data.shops.length);
r = await anon("GET", `/api/shops/${med.store.id}?areaId=vuyyuru-town`);
check("shop page has its items, without prescription and unapproved ones", r.data.items.map((p) => p.id).join() === String(cotton.id) && r.data.delivers, r.data);
check("not delivering elsewhere is said", (await anon("GET", `/api/shops/${med.store.id}?areaId=kankipadu`)).data.delivers === false);
check("shop items stay out of the product list", !(await anon("GET", "/api/products?q=biryani&limit=100")).data.items.some((p) => p.id === dish.id));

// ---------- Ordering ----------
const phone = randomPhone("8");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
const order = (items, over = {}) => shopper("POST", "/api/orders", { items, address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", areaId: "vuyyuru-town", payment: { kind: "cod" }, ...over });
r = await anon("POST", "/api/cart/quote", { items: { [dish.id]: 2 }, areaId: "vuyyuru-town" });
check("bill uses the shop's prices", r.data.subtotal === 400 && r.data.store.id === food.store.id && r.data.store.local && r.data.store.open && r.data.store.delivers, r);
check("a shop's order always pays delivery", r.data.delivery === 25 && r.data.toFreeDelivery === 0 && r.data.total === r.data.subtotal + 25 + r.data.fees.reduce((n, f) => n + f.amount, 0), r);
check("our own is still free above ₹199", (await anon("POST", "/api/cart/quote", { items: { 1: 10 } })).data.delivery === 0);
check("no coupons or khata for a shop", r.data.accepts.coupons === false && r.data.accepts.khata === false, r);
check("Pakkinti Basket still takes both", (await anon("POST", "/api/cart/quote", { items: { 1: 1 } })).data.accepts.coupons === true);
r = await anon("POST", "/api/cart/quote", { items: { [dish.id]: 5 }, coupon: "WELCOME100" });
check("coupon refused", r.code === "coupon_not_valid", r);
check("two shops in one order refused", (await order({ [dish.id]: 1, [cotton.id]: 1 })).code === "one_shop");
check("shop and Pakkinti Basket together refused", (await order({ [dish.id]: 1, 1: 1 })).code === "one_shop");
check("prescription medicine refused", (await order({ [rx.id]: 1 })).code === "needs_prescription");
check("also next to other items", (await order({ [cotton.id]: 1, [rx.id]: 1 })).code === "needs_prescription");
check("and in the bill", (await anon("POST", "/api/cart/quote", { items: { [rx.id]: 1 } })).code === "needs_prescription");
check("unapproved item refused", (await order({ [gauze.id]: 1 })).code === "unknown_product");
check("khata refused", (await order({ [dish.id]: 1 }, { payment: { kind: "khata" } })).code === "khata_not_here");
r = await order({ [dish.id]: 1 }, { address: "Home · 1, Kankipadu", pincode: "521151", areaId: "kankipadu" });
check("address the shop doesn't reach refused", r.code === "shop_not_here", r);
check("Pakkinti Basket's own closing still counts for its products", (await order({ 1: 1 })).code === "store_closed");
r = await order({ [cotton.id]: 16 });
check("more than the shelf has refused, by name", r.code === "out_of_stock" && r.data.error.items[0].name === "Cotton roll", r);

r = await order({ [dish.id]: 2, [curd.id]: 1 });
check("order from the restaurant placed", r.status === 201, r);
const placed = r.data.order;
check("it names the shop", placed.shop?.name === "Ruchi Restaurant" && placed.shop.phone && placed.storeId === food.store.id && !("fleet" in placed), placed);
check("₹4 platform fee on a shop order too", placed.platformFee?.amount === 4 && placed.fees.some((f) => f.key === "platform" && f.amount === 4), placed);
const feesOf = async () => (await admin("GET", "/api/admin/reports/sales")).data.online?.platformFeesByShop.find((s) => s.id === food.store.id);
r = await feesOf();
check("the sales report adds the fee up for the shop", r?.orders === 1 && r.amount === 4, r);
check("arrival time counts the shop's own time", placed.progress.secondsLeft === 40 * 60, placed);
check("customer's order list has it too", (await shopper("GET", "/api/orders")).data.orders[0].shop?.id === food.store.id);
check("restaurant owner gets it", (await cook("GET", "/api/owner/orders?status=open")).data.orders.some((o) => o.id === placed.id));
check("the medical shop doesn't", !(await chemist("GET", "/api/owner/orders")).data.orders.some((o) => o.id === placed.id));
check("nor the main store", !(await main("GET", "/api/owner/orders?limit=200")).data.orders.some((o) => o.id === placed.id));
check("admin sees it", (await admin("GET", "/api/admin/orders?limit=50")).data.orders.some((o) => o.id === placed.id));
r = await cook("GET", "/api/owner/home");
check("owner's home counts it, and low stock is only theirs", r.data.waiting.newOrders === 1 && r.data.lowStock.total === 0, r.data);

// ---------- Rider collects at the shop ----------
const pin = "4321";
const rd = (await admin("POST", "/api/admin/riders", { name: "Test Rider", phone: randomPhone("6"), pin })).data.rider;
rider.use((await rider("POST", "/api/rider/login", { riderId: rd.id, pin })).data.token);
await rider("PATCH", "/api/rider/me", { online: true });
await cook("POST", `/api/owner/orders/${placed.id}/status`, { status: "accepted" });
r = await rider("GET", "/api/rider/orders");
const offer = r.data.available?.find((o) => o.id === placed.id);
check("the area's Pakkinti rider is offered it, and where to collect", offer?.from.name === "Ruchi Restaurant" && offer.from.area && offer.from.lat === 16.3712, r);
r = await rider("POST", `/api/rider/orders/${placed.id}/accept`);
check("rider accepts and is sent to the shop", (r.data.order ?? r.data).store?.name === "Ruchi Restaurant", r);
await cook("POST", `/api/owner/orders/${placed.id}/status`, { status: "packed" });

r = await order({ [cotton.id]: 5 });
check("medical shop order without prescription items works", r.status === 201, r);
const left = async () => (await chemist("GET", "/api/owner/products?q=cotton")).data.items[0].stock;
check("stock taken from the shop's shelf", (await left()) === 10);
await shopper("POST", `/api/orders/${r.data.order.id}/cancel`, { reason: "Test" });
check("and put back when cancelled", (await left()) === 15);

// ---------- Closing, switching off, deleting ----------
r = await cook("PATCH", `/api/owner/products/${dish.id}`, { available: false });
check("sold out switch", r.data.product.inStock === false && r.data.product.counted === false, r);
check("sold out can't be ordered", (await order({ [dish.id]: 1 })).code === "out_of_stock");
await cook("PATCH", "/api/owner/settings", { forceClosed: true });
check("closed shop is listed as closed", (await anon("GET", "/api/shops?areaId=vuyyuru-town")).data.shops.find((s) => s.id === food.store.id).open === false);
check("and takes no orders", (await order({ [curd.id]: 1 })).code === "store_closed");
await cook("PATCH", "/api/owner/settings", { forceClosed: false });
r = await admin("PATCH", `/api/admin/stores/${food.store.id}`, { kind: "bakery" });
check("another type keeps the shop but asks for the licence again", r.data.store.kind === "bakery" && r.data.store.licence === "", r);
await admin("PATCH", `/api/admin/stores/${food.store.id}`, { kind: "restaurant", licence: FSSAI, checked: true });
r = await admin("POST", `/api/admin/stores/${food.store.id}/items`, { name: "Idli", section: "Tiffins", unit: "4 pcs", price: 40, veg: true });
check("admin adds items for a shop", r.status === 201, r);
check("admin removes one", (await admin("DELETE", `/api/admin/stores/${food.store.id}/items/${r.data.product.id}`)).status === 200);
check("admin routes need the admin", (await cook("GET", `/api/admin/stores/${food.store.id}/items`)).status === 401);
r = await admin("PATCH", `/api/admin/stores/${food.store.id}`, { active: false });
check("turned-off shop refuses orders", (await order({ [curd.id]: 1 })).code === "shop_unavailable");
check("old orders keep the shop's name", (await shopper("GET", `/api/orders/${placed.id}`)).data.order.shop.name === "Ruchi Restaurant");
await admin("PATCH", `/api/admin/stores/${med.store.id}`, { active: false });
await admin("PATCH", `/api/admin/riders/${rd.id}`, { active: false });
await admin("PATCH", "/api/admin/settings", { forceClosed: false });

console.log(`\nAll ${passed} checks passed.`);
