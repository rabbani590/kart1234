// End-to-end check of sizes and add-ons, bulk upload and download, and branches' own prices and
// products. Start the app first, then: npm run test:menu [http://localhost:3000]
// Uses the demo logins, so run it on a computer without ADMIN_PASSWORD set.
import { deflateRawSync } from "node:zlib";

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
const [admin, main, cook, chemist, branch, shopper, anon] = Array.from({ length: 7 }, session);

admin.use((await admin("POST", "/api/admin/login", { email: "admin@pakkintibasket.in", password: "basket1234" })).data.token);
main.use((await main("POST", "/api/owner/login", { phone: "9000000001", password: "owner1234" })).data.token);
await admin("PATCH", "/api/admin/settings", { openHour: 0, closeHour: 0, forceClosed: false, lateFee: 0, autoSurge: false, surgeOn: false });
const all = (await admin("GET", "/api/admin/stores")).data;
for (const s of [...all.shops, ...all.stores]) if (s.active && s.id !== "main") await admin("PATCH", `/api/admin/stores/${s.id}`, { active: false });

async function open(who, over) {
  const made = (await admin("POST", "/api/admin/stores", { phone: "9848000001", address: "Main Road, Vuyyuru", owner: { name: "Owner", phone: randomPhone("7") }, ...over })).data;
  who.use((await who("POST", "/api/owner/login", { phone: made.store.owner.phone, password: made.password })).data.token);
  who.use((await who("POST", "/api/owner/password", { current: made.password, next: "menu-test-1" })).data.token);
  return made.store;
}
const local = { homeAreaId: "vuyyuru-town", areaIds: ["vuyyuru-town"], openHour: 0, closeHour: 0, checked: true };
const food = await open(cook, { ...local, name: "Ruchi Restaurant", kind: "restaurant", licence: "10012345000123" });
await open(chemist, { ...local, name: "Sai Medicals", kind: "medical", licence: "AP/06/20B/1234" });

// ---------- Sizes and add-ons ----------
const dish = { name: "Chicken biryani", section: "Biryani & rice", unit: "1 plate", veg: false, available: true };
let r = await cook("POST", "/api/owner/products", { ...dish, sizes: [{ name: "Half", price: 120 }, { name: "half", price: 100 }] });
check("two sizes with one name refused", r.code === "bad_field", r);
r = await cook("POST", "/api/owner/products", { ...dish, sizes: [{ name: "Half", price: 0 }] });
check("a size needs a price", r.code === "bad_field", r);
r = await cook("POST", "/api/owner/products", { ...dish, sizes: [{ name: "Full", price: 220 }, { name: "Half", price: 120 }], addons: [{ name: "Raita", price: 20, veg: true }, { name: "Boiled egg", price: 15, veg: false }] });
check("a dish with sizes and add-ons, priced from its smallest", r.status === 201 && r.data.product.price === 120 && r.data.product.sizes.length === 2 && r.data.product.addons.length === 2, r);
const biryani = r.data.product;
const [full, half] = biryani.sizes;
const [raita, egg] = biryani.addons;
r = await cook("PATCH", `/api/owner/products/${biryani.id}`, { price: 99 });
check("one price for a dish with sizes refused", r.code === "has_sizes", r);
r = await chemist("POST", "/api/owner/products", { name: "Balm", section: "First aid", unit: "10 g", price: 40, stock: 5, rx: false, sizes: [{ name: "Big", price: 60 }] });
check("no sizes on medical items", r.code === "bad_field", r);

const phone = randomPhone("8");
const otp = (await shopper("POST", "/api/auth/send-otp", { phone })).data;
shopper.use((await shopper("POST", "/api/auth/verify-otp", { phone, otp: otp.demoOtp, otpToken: otp.otpToken })).data.token);
const at = { address: "Home · 1-2, Main Road, Vuyyuru", pincode: "521165", areaId: "vuyyuru-town", payment: { kind: "cod" } };
const order = (items, over = {}) => shopper("POST", "/api/orders", { items, ...at, ...over });
const bill = (items, areaId = "vuyyuru-town") => anon("POST", "/api/cart/quote", { items, areaId });
const line = (size, addons = []) => biryani.id + 1e9 * ((size?.id ?? 0) + 100 * addons.reduce((n, a) => n + 2 ** (a.id - 1), 0));

r = await bill({ [line(full, [raita, egg])]: 2, [line(half)]: 1 });
check("the bill adds size and add-ons", r.data.subtotal === 2 * (220 + 20 + 15) + 120, r);
check("and names them", r.data.items.some((i) => i.name === "Chicken biryani" && i.unit === "Full + Raita + Boiled egg"), r.data.items);
r = await bill({ [biryani.id]: 1 });
check("an old app without sizes gets the smallest, named", r.data.subtotal === 120 && r.data.items[0].unit === "Half", r);
check("an unknown size refused", (await bill({ [line({ id: 9 })]: 1 })).code === "unknown_product");
check("an unknown add-on refused", (await bill({ [line(full, [{ id: 7 }])]: 1 })).code === "unknown_product");
check("a size on Pakkinti Basket's own product refused", (await bill({ [1e9 + 1]: 1 })).code === "unknown_product");
check("a number far too big refused", (await bill({ "99999999999999999999": 1 })).code === "unknown_product");

r = await order({ [line(full, [raita])]: 2, [line(half)]: 1 });
check("order with sizes placed", r.status === 201 && r.data.order.subtotal === 600, r);
const placed = r.data.order;
const seen = (await cook("GET", `/api/owner/orders/${placed.id}`)).data.order;
check("the kitchen sees size and add-ons", seen.lines.some((l) => l.unit === "Full + Raita" && l.size === "Full" && l.extras.join() === "Raita" && l.qty === 2), seen.lines);
r = await admin("PUT", `/api/staff/orders/${placed.id}/packing`, { lines: { [line(full, [raita])]: { picked: 1, missing: 1 }, [line(half)]: { picked: 1 } } });
check("each choice is packed as its own line", r.status === 200 && r.data.order.fulfilment.lines[line(full, [raita])].missing === 1, r);
await cook("POST", `/api/owner/orders/${placed.id}/status`, { status: "packed" });
r = (await cook("GET", `/api/owner/orders/${placed.id}`)).data.order;
check("what was missing is taken off with its add-ons", r.packRefund === 240, r);
await cook("POST", `/api/owner/orders/${placed.id}/status`, { status: "delivered" });
r = await shopper("POST", `/api/orders/${placed.id}/issues`, { productId: line(half), qty: 1, kind: "wrong" });
check("a problem with one choice can be reported", r.status < 300, r);
r = (await cook("GET", "/api/owner/sales?days=1")).data;
const sold = (r.sales?.topProducts ?? r.topProducts).filter((p) => p.name === "Chicken biryani");
check("sales are counted by size", sold.length === 2 && sold.some((p) => p.unit === "Full" && p.qty === 2), r);

r = await cook("PATCH", `/api/owner/products/${biryani.id}`, { sizes: [{ id: full.id, name: "Full", price: 240 }, { id: half.id, name: "Half", price: 130, off: true }] });
check("owner changes sizes; numbers stay", r.data.product.sizes.map((s) => s.id).join() === `${full.id},${half.id}` && r.data.product.price === 240, r);
check("a sold out size can't be ordered", (await order({ [line(half)]: 1 })).code === "out_of_stock");
check("the other still can", (await bill({ [line(full)]: 1 })).data.subtotal === 240);
r = await cook("PATCH", `/api/owner/products/${biryani.id}`, { addons: [{ name: "Raita", price: 25 }, { name: "Curd", price: 10 }] });
check("a new add-on doesn't take a removed one's number", r.data.product.addons[0].id === raita.id && r.data.product.addons[1].id !== egg.id, r);
r = await cook("PATCH", `/api/owner/products/${biryani.id}`, { stock: 3 });
check("counted together", (await order({ [line(full)]: 2, [line(full, [raita])]: 2 })).code === "out_of_stock", r);
r = await order({ [line(full)]: 1, [line(full, [raita])]: 1 });
const left = async () => (await cook("GET", "/api/owner/products?q=biryani")).data.items[0].stock;
check("both choices come off one shelf", r.status === 201 && (await left()) === 1, r);
await shopper("POST", `/api/orders/${r.data.order.id}/cancel`, { reason: "Test" });
check("and go back when cancelled", (await left()) === 3);
r = (await admin("GET", "/api/admin/changes?q=biryani")).data;
check("size prices are in the change log", !r || JSON.stringify(r).includes("Full ₹240"), r);

// ---------- Bulk upload ----------
const typed = `Biryani & rice:
1. Mutton biryani half 180 full 320
Veg pulao - Rs. 110/-

Tiffins
Idli (4 pcs) 40
Masala dosa ₹60
Egg dosa 70
Chef special 200
Chef platter 500 nv
Mystery dish
Chicken biryani half 125 full 240`;
r = await cook("POST", "/api/owner/products/bulk", { text: typed, dryRun: true });
const row = (name) => r.data.rows.find((x) => x.name === name);
check("a typed menu is read", r.data.added === 6 && r.data.updated === 1 && r.data.errors === 2, r.data);
check("half and full", row("Mutton biryani")?.sizes === "Half:180; Full:320" && row("Mutton biryani").veg === false, r.data);
check("pack size and price", row("Idli")?.unit === "4 pcs" && row("Idli").price === 40 && row("Idli").veg === true, r.data);
check("non-veg from the name, or as written", row("Egg dosa").veg === false && row("Chef platter").veg === false, r.data);
check("asks when it can't tell", /veg or non-veg/.test(row("Chef special").error) && /No price/.test(row("Mystery dish").error), r.data);
check("a preview changes nothing", (await cook("GET", "/api/owner/products")).data.total === 1);
r = await cook("POST", "/api/owner/products/bulk", { text: typed });
check("saving adds the good rows", r.data.added === 6 && (await cook("GET", "/api/owner/products")).data.total === 7, r.data);
r = (await cook("GET", "/api/owner/products?section=Tiffins")).data;
check("under the section written above them, on sale", r.items.some((p) => p.name === "Idli" && p.available && !p.counted), r);
r = (await cook("GET", "/api/owner/products?q=chicken")).data.items[0];
check("an existing dish keeps its add-ons and gets the new prices", r.sizes.find((s) => s.name === "Half").price === 125 && r.addons.length === 2, r);

const sheet = (await cook("GET", "/api/owner/products/export")).data.csv;
check("the list downloads as a sheet", sheet.includes("Mutton biryani") && sheet.includes("Half:180; Full:320"), sheet);
r = await cook("POST", "/api/owner/products/bulk", { text: sheet, dryRun: true });
check("sent back unchanged, nothing changes", r.data.same === 7 && !r.data.errors, r.data);
r = await cook("POST", "/api/owner/products/bulk", { text: sheet.replace(/(Idli,Tiffins,4 pcs,)40/, "$145").replace("Raita:25; Curd:10", "Raita:30") });
check("a changed sheet changes only that", r.data.updated === 2 && r.data.same === 5 && r.data.rows.some((x) => x.name === "Idli" && x.was === 40 && x.price === 45), r.data);

// A small Excel file, made by hand.
function xlsx(rows) {
  const strings = [...new Set(rows.flat().filter((v) => typeof v === "string"))];
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const cell = (v, r, c) => (v === "" ? "" : typeof v === "number" ? `<c r="${"ABCDEFGH"[c]}${r + 1}"><v>${v}</v></c>` : `<c r="${"ABCDEFGH"[c]}${r + 1}" t="s"><v>${strings.indexOf(v)}</v></c>`);
  const files = {
    "xl/sharedStrings.xml": `<sst>${strings.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join("")}</sst>`,
    "xl/worksheets/sheet1.xml": `<worksheet><sheetData>${rows.map((x, i) => `<row r="${i + 1}">${x.map((v, c) => cell(v, i, c)).join("")}</row>`).join("")}</sheetData></worksheet>`,
  };
  const parts = [];
  const dir = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(Buffer.from(text));
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(8, 8);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(data.length, 20);
    entry.writeUInt16LE(name.length, 28);
    entry.writeUInt32LE(offset, 42);
    parts.push(head, Buffer.from(name), data);
    dir.push(entry, Buffer.from(name));
    offset += 30 + name.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(2, 10);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...dir, end]).toString("base64");
}
r = await cook("POST", "/api/owner/products/bulk", { file: xlsx([["Item name", "Rate (₹)", "Veg/Non-veg", "Section"], ["Curd & rice", 60, "Veg", "Meals"], ["Fish fry", "₹ 1,150", "Non veg", "Starters"], ["Bad row", "abc", "Veg", ""]]) });
check("an Excel file is read", r.data?.added === 2 && r.data.errors === 1 && r.data.rows[1].price === 1150 && r.data.rows[2].row === 4, r);
r = await cook("POST", "/api/owner/products/bulk", { dryRun: true, text: "Biryani:\nPrawns biryani 260\n\nOur specials:\nMutton fry 240" });
check("a title like Biryani goes to the section Biryani & rice, a new title makes a new one", r.data.rows?.[0].section === "Biryani & rice" && r.data.rows[1].section === "Our specials", r);
check("a photo is refused", (await cook("POST", "/api/owner/products/bulk", { file: Buffer.from([0xff, 0xd8, 0xff, 0, 1, 2]).toString("base64") })).code === "bad_file");
check("a broken Excel file too", (await cook("POST", "/api/owner/products/bulk", { file: Buffer.from("PK\u0003\u0004nothing here").toString("base64") })).code === "bad_file");
check("too many rows refused", (await cook("POST", "/api/owner/products/bulk", { items: Array(501).fill({ name: "x" }) })).code === "too_many");
r = await cook("POST", "/api/owner/products/bulk", { items: [{ id: biryani.id + 1e6, price: 1 }] });
check("not another shop's item", r.data.errors === 1, r);
check("login needed", (await anon("POST", "/api/owner/products/bulk", { text: "x 1" })).status === 401);
r = await chemist("POST", "/api/owner/products/bulk", { text: "Cotton roll 100 g 45\nCrepe bandage 90", rx: false });
check("medical items wait for the admin", r.data.added === 2 && (await chemist("GET", "/api/owner/products")).data.items.every((p) => p.pending), r);
check("and need the prescription answer", (await chemist("POST", "/api/owner/products/bulk", { text: "Some syrup 45" })).data.errors === 1);
r = await admin("POST", `/api/admin/stores/${food.id}/items/bulk`, { text: "Veg noodles 90", section: "Starters" });
check("the admin uploads for a shop", r.data.added === 1, r);

// ---------- Branches ----------
const kankipadu = await open(branch, { name: "Kankipadu branch", areaIds: ["kankipadu"] });
const products = (await admin("GET", "/api/admin/products?limit=200")).data.items;
const [p, q] = products.filter((x) => x.price > 10 && x.mrp > x.price);
const priceAt = async (id, areaId) => (await anon("GET", `/api/products/${id}?areaId=${areaId}`)).data?.product;
await branch("POST", "/api/owner/stock", { items: [{ productId: p.id, qty: 20 }, { productId: q.id, qty: 20 }] });
r = await branch("PATCH", `/api/owner/products/${p.id}`, { price: p.price - 5 });
check("a branch sets its own price", r.data.product?.price === p.price - 5 && r.data.product.shared.price === p.price, r);
check("customers there see it", (await priceAt(p.id, "kankipadu")).price === p.price - 5);
check("other areas don't", (await priceAt(p.id, "vuyyuru-town")).price === p.price && (await priceAt(p.id, "")).price === p.price);
check("the bill there uses it", (await bill({ [p.id]: 1 }, "kankipadu")).data.subtotal === p.price - 5 && (await bill({ [p.id]: 1 })).data.subtotal === p.price);
check("so does the website's list", (await anon("GET", "/api/catalog?areaId=kankipadu")).data.catalog.edits[p.id]?.price === p.price - 5 || (await anon("GET", "/api/catalog?areaId=kankipadu")).data.catalog.added.some((x) => x.id === p.id && x.price === p.price - 5));
r = await branch("PATCH", `/api/owner/products/${p.id}`, { price: p.mrp + 1 });
check("price over MRP refused", r.code === "price_over_mrp", r);
r = await branch("PATCH", `/api/owner/products/${p.id}`, { name: "Mine" });
check("shared names are not a branch's to change", r.code === "admin_only", r);
r = await order({ [p.id]: 2 }, { address: "Home · 1, Kankipadu", pincode: "521151", areaId: "kankipadu" });
check("an order there is charged the branch's price", r.data.order?.lines[0].price === p.price - 5 && r.data.order.storeId === kankipadu.id, r);
r = await branch("PATCH", `/api/owner/products/${p.id}`, { price: null });
check("back to the shared price", r.data.product.price === p.price && !r.data.product.shared, r);
r = await branch("PATCH", `/api/owner/products/${q.id}`, { hidden: true });
check("a branch stops selling a product", r.data.product.hidden === true && !(await priceAt(q.id, "kankipadu")) && !!(await priceAt(q.id, "vuyyuru-town")), r);
check("it can't be ordered there", (await bill({ [q.id]: 1 }, "kankipadu")).code === "unknown_product");
await branch("PATCH", `/api/owner/products/${q.id}`, { hidden: false });
r = await branch("POST", "/api/owner/products", { name: "Kankipadu jaggery", brand: "Local", category: p.category, subcategory: p.subcategory, unit: "1 kg", price: 70, stock: 9 });
check("a branch adds its own product", r.status === 201 && r.data.product.own && r.data.product.stock === 9, r);
const jaggery = r.data.product;
const list = async (areaId) => (await anon("GET", `/api/products?q=jaggery&limit=100&areaId=${areaId}`)).data.items.some((x) => x.id === jaggery.id);
check("sold only in its areas", (await list("kankipadu")) && !(await list("vuyyuru-town")));
check("and ordered only there", (await bill({ [jaggery.id]: 1 }, "kankipadu")).data.subtotal === 70 && (await bill({ [jaggery.id]: 1 })).code === "unknown_product");
check("not on the admin's shared list", !(await admin("GET", "/api/admin/products?q=jaggery")).data.items.some((x) => x.id === jaggery.id));
r = await branch("PATCH", `/api/owner/products/${jaggery.id}`, { name: "Palm jaggery", price: 75 });
check("and changes everything about it", r.data.product?.name === "Palm jaggery" && r.data.product.price === 75 && r.data.product.mrp === 75, r);
check("shared products can't be deleted", (await branch("DELETE", `/api/owner/products/${p.id}`)).code === "admin_only");
r = await branch("POST", "/api/owner/products/bulk", { text: `Name,Price,Stock,Category\n"${p.name}",${p.price - 3},33,\nLocal ghee,300,4,${p.category}\nNo category,10,1,`, dryRun: true });
check("branch upload preview", r.data.rows.length === 3 && r.data.errors >= 1, r.data);
r = await branch("POST", "/api/owner/products/bulk", { items: [{ id: p.id, price: p.price - 3, stock: 33 }, { name: "Local ghee", price: 300, stock: 4, category: p.category }] });
check("branch bulk save", r.data.updated === 1 && r.data.added === 1, r.data);
r = (await branch("GET", `/api/owner/products?q=${p.id}`)).data.items[0];
check("with its price and stock", r.price === p.price - 3 && r.stock === 33, r);
check("the main store's are untouched", (await main("GET", `/api/owner/products?q=${p.id}`)).data.items.find((x) => x.id === p.id).price === p.price);
r = (await branch("GET", "/api/owner/products?category=own")).data;
check("its own products listed apart", r.total === 2, r);
check("removes its own", (await branch("DELETE", `/api/owner/products/${jaggery.id}`)).status === 200 && !(await list("kankipadu")));
r = await main("POST", "/api/owner/products/bulk", { text: (await main("GET", "/api/owner/products/export")).data.csv.split("\r\n").slice(0, 200).join("\n"), dryRun: true });
check("the main store's sheet goes back unchanged", r.data.same === r.data.rows.length && r.data.same > 50, r.data);
r = await main("POST", "/api/owner/products/bulk", { text: `Name\tCategory\tPack\tPrice\nBulk test tea ${Date.now()}\t${p.category}\t250 g\t99` });
check("cells pasted from a sheet add a shared product", r.data.added === 1, r);

for (const s of [food, kankipadu]) await admin("PATCH", `/api/admin/stores/${s.id}`, { active: false });
// ---------- Typed lists find the right shelf ----------
r = await main("POST", "/api/owner/products/bulk", { dryRun: true, text: "Country tomato 1 kg 45\nZzyzx 1 pc 99" });
check("a typed vegetable gets its shelf from a common product, an unknown word is asked about", r.data.rows[0].action === "add" && r.data.rows[0].section === "Fresh Vegetables" && r.data.rows[1].action === "error", r);

console.log(`\nAll ${passed} checks passed.`);
