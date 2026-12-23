// End-to-end check of calories and protein on dishes, "Make it healthy", and "Cook it or order it".
// Start the app first, then: npm run test:healthy [http://localhost:3000]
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
const [admin, cook, chemist, shopper, anon] = Array.from({ length: 5 }, session);

admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
async function open(who, over) {
  const made = (await admin("POST", "/api/admin/stores", { phone: "9848000001", address: "Main Road, Vuyyuru", homeAreaId: "vuyyuru-town", areaIds: ["vuyyuru-town"], openHour: 0, closeHour: 0, checked: true, owner: { name: "Owner", phone: randomPhone("7") }, ...over })).data;
  who.use((await who("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).data.token);
  who.use((await who("POST", "/api/owner/password", { current: made.password, next: "healthy-test-1" })).data.token);
  return made.store;
}
const food = await open(cook, { name: "Arogya Restaurant", kind: "restaurant", licence: "10012345000123" });
await open(chemist, { name: "Sai Medicals", kind: "medical", licence: "AP/06/20B/1234" });
const item = async (id) => (await anon("GET", `/api/shops/${food.id}?areaId=vuyyuru-town`)).data.items.find((p) => p.id === id);
const serving = (kcal, protein) => ({ per: "serving", kcal, protein });

// ---------- Calories and protein ----------
let r = await cook("POST", "/api/owner/products", { name: "Curd rice", section: "Meals", unit: "1 plate", price: 60, veg: true });
const plain = r.data.product;
check("a dish without facts has none", r.status === 201 && !plain.nutrition && !plain.food, r);
r = await cook("PATCH", `/api/owner/products/${plain.id}`, { nutrition: serving(320, 9.5), food: { jain: true, peanuts: "none" } });
check("the restaurant types calories, protein, Jain and peanuts", r.data.product.nutrition.kcal === 320 && r.data.product.nutrition.protein === 9.5 && r.data.product.food.peanuts === "none", r);
let p = await item(plain.id);
check("customers see them", p.nutrition.kcal === 320 && p.food.jain === true, p);
r = await cook("PATCH", `/api/owner/products/${plain.id}`, { price: 65 });
check("a new price keeps the facts", r.data.product.nutrition.kcal === 320, r);
r = await cook("PATCH", `/api/owner/products/${plain.id}`, { nutrition: serving(-5, 3) });
check("a negative number is refused", r.code === "bad_field", r);
r = await cook("POST", "/api/owner/products", { name: "Egg fry", section: "Starters", unit: "1 plate", price: 80, veg: false, food: { jain: true } });
check("a non-veg dish can't be Jain", r.code === "bad_field", r);
r = await chemist("POST", "/api/owner/products", { name: "Balm", section: "First aid", unit: "10 g", price: 40, stock: 5, rx: false, nutrition: serving(10, 1) });
check("a medical shop can't type calories", r.code === "bad_field", r);
r = await cook("PATCH", `/api/owner/products/${plain.id}`, { nutrition: null });
check("the restaurant takes the numbers off again", !r.data.product.nutrition && r.data.product.food.jain === true, r);

// ---------- Sizes and healthy choices ----------
r = await cook("POST", "/api/owner/products", {
  name: "Spl. Chicken Biriyani", section: "Biryani & rice", unit: "1 plate", veg: false,
  sizes: [{ name: "Half", price: 120, nutrition: serving(450, 24) }, { name: "Full", price: 220 }],
  addons: [{ name: "Raita", price: 20, veg: true }, { name: "Less oil", price: 0 }, { name: "Extra protein", price: 40, veg: false, nutrition: serving(100, 15) }],
});
const biryani = r.data.product;
const [half, full] = biryani.sizes;
const [raita, lessOil, protein] = biryani.addons;
check("each size has its own numbers", r.status === 201 && half.nutrition.kcal === 450 && !full.nutrition && biryani.nutrition.kcal === 450, r);
r = await cook("PATCH", `/api/owner/products/${biryani.id}`, { sizes: [{ id: half.id, name: "Half", price: 125 }, { id: full.id, name: "Full", price: 220 }] });
check("an app that doesn't know the facts keeps them", r.data.product.sizes[0].nutrition.kcal === 450 && r.data.product.addons[2].nutrition.protein === 15, r);
r = await cook("POST", "/api/owner/products/bulk", { text: "Id,Name,Sizes,Add-ons\n" + `${biryani.id},Spl. Chicken Biriyani,Half:120; Full:220,Raita:20; Less oil:0; Extra protein:40` });
check("a sheet keeps them too", r.data.errors === 0 && (await item(biryani.id)).sizes[0].nutrition?.kcal === 450, r);

const line = (size, addons = []) => biryani.id + 1e9 * (size.id + 100 * addons.reduce((n, a) => n + 2 ** (a.id - 1), 0));
r = await anon("POST", "/api/cart/quote", { items: { [line(half, [lessOil, protein])]: 1 }, areaId: "vuyyuru-town" });
check("less oil is free, extra protein has its price", r.data.items[0].price === 160 && r.data.items[0].unit === "Half + Less oil + Extra protein", r);
const phone = randomPhone("6");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
r = await shopper("POST", "/api/orders", { items: { [line(full, [lessOil, raita])]: 1 }, address: "Test house, Main Road, Vuyyuru 521165", areaId: "vuyyuru-town", payment: { kind: "cod" } });
check("the order says how to cook it", r.status === 201 && r.data.order.lines[0].extras.includes("Less oil"), r);
r = await cook("GET", `/api/owner/orders`);
check("the restaurant reads it on the order", JSON.stringify(r.data).includes("Less oil"), r);

// ---------- Cook it or order it ----------
p = await item(biryani.id);
check("the dish leads to its recipe", p.recipe === "chicken-biryani", p);
r = await anon("GET", "/api/recipes/chicken-biryani/dishes?areaId=vuyyuru-town");
check("the recipe leads to the dish", r.data.dishes.some((d) => d.id === biryani.id && d.price === 120 && d.from && d.shop.name === "Arogya Restaurant"), r);
r = await anon("GET", "/api/recipes/chicken-biryani/dishes?areaId=kankipadu");
check("not where the restaurant doesn't deliver", !r.data.dishes.some((d) => d.id === biryani.id), r);
await cook("PATCH", `/api/owner/products/${biryani.id}`, { available: false });
r = await anon("GET", "/api/recipes/chicken-biryani/dishes?areaId=vuyyuru-town");
check("not while it is sold out", !r.data.dishes.some((d) => d.id === biryani.id), r);
r = await cook("POST", "/api/owner/products", { name: "Chicken fry piece biryani", section: "Biryani & rice", unit: "1 plate", price: 200, veg: false });
check("another dish gets no recipe", !(await item(r.data.product.id)).recipe, r);
r = await anon("GET", "/api/recipes/no-such-dish/dishes");
check("unknown recipe", r.status === 404, r);

console.log(`\nAll ${passed} checks passed.`);
